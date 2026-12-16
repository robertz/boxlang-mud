"use strict";

const HISTORY_MAX = 50;
const SCROLLBACK_MAX = 2000;

function escapeHtml( text ) {
	return text.replace( /&/g, "&amp;" ).replace( /</g, "&lt;" ).replace( />/g, "&gt;" ).replace( /"/g, "&quot;" );
}

// Colours and bold only; every other escape sequence is dropped.
function ansiToHtml( text ) {
	const parts = escapeHtml( text ).split( /\x1b\[([0-9;]*)m/ );
	let html = "";
	let bold = false;
	let colour = "";
	let open = false;
	for ( let i = 0; i < parts.length; i++ ) {
		if ( i % 2 === 0 ) {
			html += parts[ i ].replace( /\x1b\[[0-9;?]*[A-Za-z]|\x1b/g, "" );
			continue;
		}
		for ( const code of ( parts[ i ] || "0" ).split( ";" ).map( Number ) ) {
			if ( code === 0 ) { bold = false; colour = ""; }
			else if ( code === 1 ) { bold = true; }
			else if ( ( code >= 30 && code <= 37 ) || ( code >= 90 && code <= 97 ) ) { colour = "c" + code; }
		}
		if ( open ) { html += "</span>"; open = false; }
		const classes = [ bold ? "b" : "", colour ].filter( Boolean ).join( " " );
		if ( classes ) { html += '<span class="' + classes + '">'; open = true; }
	}
	return html + ( open ? "</span>" : "" );
}

const el = ( id ) => document.getElementById( id );
const output = el( "output" );
const input = el( "input" );
const history = [];
let historyAt = 0;
let masked = false;
let socket = null;

// The token outlives a reload or a tab the phone threw away, not the tab itself.
const RESUME_KEY = "mud.resume";
const RETRY_SECONDS = [ 1, 2, 5, 10, 20, 30 ];
const ASLEEP_MS = 90000;
let resuming = false;
let held = [];
let tries = 0;
let retryTimer = 0;
let lostAt = 0;

function readResume() {
	try { return JSON.parse( sessionStorage.getItem( RESUME_KEY ) ) || null; } catch ( e ) { return null; }
}

function keepResume( data ) {
	try {
		if ( data ) { sessionStorage.setItem( RESUME_KEY, JSON.stringify( data ) ); }
		else { sessionStorage.removeItem( RESUME_KEY ); }
	} catch ( e ) { /* storage turned off: the player logs in by hand */ }
}

function append( html ) {
	const pinned = output.scrollHeight - output.scrollTop - output.clientHeight < 40;
	const line = document.createElement( "div" );
	line.innerHTML = html;
	output.appendChild( line );
	while ( output.childElementCount > SCROLLBACK_MAX ) {
		output.firstElementChild.remove();
	}
	if ( pinned ) {
		output.scrollTop = output.scrollHeight;
	}
}

function setMask( on ) {
	masked = on;
	input.type = on ? "password" : "text";
}

function setBar( name, value, max ) {
	el( name + "-text" ).textContent = value + " / " + max;
	el( name + "-bar" ).style.width = ( max > 0 ? Math.max( 0, Math.min( 100, ( value / max ) * 100 ) ) : 0 ) + "%";
}

const handlers = {
	"text": ( d ) => {
		// The greeting and the question of a name are for someone logging in.
		if ( resuming ) { held.push( d ); } else { append( ansiToHtml( String( d ) ) ); }
	},
	"Session.Resume": ( d ) => {
		const answered = resuming;
		resuming = false;
		if ( d.token ) {
			keepResume( { token: d.token, seconds: d.seconds } );
			tries = 0;
			lostAt = 0;
		} else {
			keepResume( null );
			if ( answered ) { append( '<span class="system">*** Please log in again ***</span>' ); }
			for ( const text of held ) { append( ansiToHtml( String( text ) ) ); }
		}
		held = [];
		if ( answered ) { setStatus( "connected", "Connected" ); }
	},
	"prompt": ( d ) => { el( "prompt" ).textContent = String( d ); },
	"input": ( d ) => setMask( !!( d && d.mask ) ),
	"Char.Vitals": ( d ) => { setBar( "hp", d.hp, d.maxhp ); setBar( "mp", d.mp, d.maxmp ); },
	"Char.Status": ( d ) => {
		el( "level-text" ).textContent = d.level;
		el( "xp-text" ).textContent = d.span > 0 ? d.tnl + " to go" : d.xp;
		el( "xp-bar" ).style.width = ( d.span > 0 ? Math.max( 0, Math.min( 100, ( 1 - d.tnl / d.span ) * 100 ) ) : 100 ) + "%";
	},
	"Char.Affects": ( d ) => showEffects( Array.isArray( d ) ? d : [] ),
	"Room.Info": ( d ) => {
		el( "room-name" ).textContent = d.name;
		el( "room-area" ).textContent = d.area;
		exits = d.exits || {};
		for ( const button of el( "compass" ).querySelectorAll( "button" ) ) {
			button.disabled = !( d.exits && button.dataset.dir in d.exits );
		}
	},
	"Room.Map": drawMap
};

const ENDING_SECONDS = 30;
let effects = [];

function showEffects( list ) {
	effects = list.map( ( d ) => ( { name: String( d.name ), amount: d.amount, counts: d.counts || "damage", fixed: d.left, until: Date.now() + d.seconds * 1000 } ) );
	el( "effects" ).replaceChildren( ...effects.map( ( effect ) => {
		const row = document.createElement( "li" );
		const name = document.createElement( "span" );
		effect.left = document.createElement( "span" );
		effect.left.className = "left";
		effect.row = row;
		name.textContent = effect.name + ( effect.amount > 0 ? " (" + effect.amount + ")" : "" );
		if ( effect.amount > 0 ) { name.title = "Takes " + effect.amount + " more " + effect.counts + " for you"; }
		row.append( name, effect.left );
		return row;
	} ) );
	el( "no-effects" ).hidden = effects.length > 0;
	countDown();
}

function countDown() {
	for ( const effect of effects ) {
		if ( effect.fixed ) {
			effect.left.textContent = effect.fixed;
			continue;
		}
		const seconds = Math.max( 0, Math.ceil( ( effect.until - Date.now() ) / 1000 ) );
		effect.left.textContent = Math.floor( seconds / 60 ) + ":" + String( seconds % 60 ).padStart( 2, "0" );
		effect.row.classList.toggle( "ending", seconds <= ENDING_SECONDS );
	}
}
setInterval( countDown, 1000 );

const STEP = { north: [ 0, -1 ], east: [ 1, 0 ], south: [ 0, 1 ], west: [ -1, 0 ] };
const BACK = { north: "south", east: "west", south: "north", west: "east" };
const CELL = 38;
const BOX = 20;
const MAP_MIN_SPAN_X = 4;
const MAP_MIN_SPAN_Y = 2;
const AWAY_LABEL_CELLS = 3;
let exits = {};

function svgNode( tag, attributes, text ) {
	const node = document.createElementNS( "http://www.w3.org/2000/svg", tag );
	for ( const name in attributes ) { node.setAttribute( name, attributes[ name ] ); }
	if ( text !== undefined ) { node.textContent = text; }
	return node;
}

function act( line ) {
	if ( !masked ) {
		submit( line );
		input.focus();
	}
}

// The label sits just above what it names, kept inside the card.
function showTip( node, text ) {
	const tip = el( "map-tip" );
	const card = tip.parentElement.getBoundingClientRect();
	const at = node.getBoundingClientRect();
	tip.textContent = text;
	tip.hidden = false;
	const left = at.left + at.width / 2 - card.left - tip.offsetWidth / 2;
	tip.style.left = Math.max( 6, Math.min( card.width - tip.offsetWidth - 6, left ) ) + "px";
	tip.style.top = Math.max( 6, at.top - card.top - tip.offsetHeight - 6 ) + "px";
}

function hideTip() {
	el( "map-tip" ).hidden = true;
}

const HOLD_MS = 450;
let tipHeld = false;

// A finger cannot hover, so holding one on the map says what a mouse would
// be told, and the click that follows is not a step.
function hint( node, text, onClick ) {
	let timer = 0;
	node.addEventListener( "touchstart", () => {
		tipHeld = false;
		timer = setTimeout( () => { tipHeld = true; showTip( node, text.replace( ": click to", ": tap to" ) ); }, HOLD_MS );
	}, { passive: true } );
	for ( const over of [ "touchend", "touchmove", "touchcancel" ] ) {
		node.addEventListener( over, () => clearTimeout( timer ), { passive: true } );
	}
	node.addEventListener( "contextmenu", ( event ) => { if ( tipHeld ) { event.preventDefault(); } } );
	node.addEventListener( "click", ( event ) => {
		if ( tipHeld ) {
			tipHeld = false;
			event.stopImmediatePropagation();
		}
	} );
	node.addEventListener( "mouseenter", () => showTip( node, text ) );
	node.addEventListener( "mouseleave", hideTip );
	node.addEventListener( "click", () => showTip( node, onClick || text ) );
}

function drawMap( map ) {
	const svg = el( "map" );
	svg.replaceChildren();
	hideTip();
	const rooms = ( map && map.rooms ) || [];
	if ( !rooms.length ) {
		svg.removeAttribute( "viewBox" );
		return;
	}
	const links = ( map.links || [] ).filter( ( link ) => link.way in STEP );
	const away = ( map.away || [] ).filter( ( exit ) => exit.way in STEP );
	// An area's name runs sideways, so a way out east or west needs more room than one north or south.
	const ends = away.map( ( exit ) => ( { x: exit.x + STEP[ exit.way ][ 0 ] * AWAY_LABEL_CELLS, y: exit.y + STEP[ exit.way ][ 1 ] } ) );
	const xs = rooms.concat( ends ).map( ( spot ) => spot.x );
	const ys = rooms.concat( ends ).map( ( spot ) => spot.y );
	const spanX = Math.max( MAP_MIN_SPAN_X, Math.max( ...xs ) - Math.min( ...xs ) ) + 1.6;
	const spanY = Math.max( MAP_MIN_SPAN_Y, Math.max( ...ys ) - Math.min( ...ys ) ) + 1.6;
	const midX = ( Math.max( ...xs ) + Math.min( ...xs ) ) / 2;
	const midY = ( Math.max( ...ys ) + Math.min( ...ys ) ) / 2;
	svg.setAttribute( "viewBox", [ ( midX - spanX / 2 ) * CELL, ( midY - spanY / 2 ) * CELL, spanX * CELL, spanY * CELL ].join( " " ) );
	const stepTo = {};
	for ( const link of links ) {
		const [ dx, dy ] = STEP[ link.way ];
		const farX = link.x + dx;
		const farY = link.y + dy;
		const fromHere = link.x === 0 && link.y === 0;
		const toHere = farX === 0 && farY === 0;
		if ( fromHere && link.way in exits ) { stepTo[ farX + "," + farY ] = link.way; }
		if ( toHere && BACK[ link.way ] in exits ) { stepTo[ link.x + "," + link.y ] = BACK[ link.way ]; }
		svg.append( svgNode( "line", { class: "link" + ( link.fog ? " fog" : "" ), x1: link.x * CELL, y1: link.y * CELL, x2: farX * CELL, y2: farY * CELL } ) );
		if ( link.door ) {
			const beside = fromHere || toHere;
			const closed = link.door === "closed";
			const across = link.way === "south";
			const x = ( link.x + farX ) / 2 * CELL;
			const y = ( link.y + farY ) / 2 * CELL;
			const bar = svgNode( "line", {
				class: "door" + ( closed ? "" : " open" ) + ( beside ? " near" : "" ),
				x1: x - ( across ? 9 : 0 ), y1: y - ( across ? 0 : 9 ), x2: x + ( across ? 9 : 0 ), y2: y + ( across ? 0 : 9 )
			} );
			hint( bar, "A door, " + link.door + ( beside ? ": click to " + ( closed ? "open" : "close" ) + " it" : "" ), beside ? "" : "A door, " + link.door + ". You have to be beside it." );
			if ( beside ) {
				const way = fromHere ? link.way : BACK[ link.way ];
				bar.addEventListener( "click", () => act( ( closed ? "open " : "close " ) + way ) );
			}
			svg.append( bar );
		}
	}
	for ( const exit of away ) {
		const [ dx, dy ] = STEP[ exit.way ];
		svg.append( svgNode( "line", { class: "link fog", x1: exit.x * CELL, y1: exit.y * CELL, x2: ( exit.x + dx * 0.7 ) * CELL, y2: ( exit.y + dy * 0.7 ) * CELL } ) );
		const label = svgNode( "text", { class: "away", x: ( exit.x + dx * 0.78 ) * CELL + ( dx ? 0 : 6 ), y: ( exit.y + dy * 0.78 ) * CELL + 3 }, exit.area );
		if ( dx ) { label.setAttribute( "text-anchor", dx > 0 ? "start" : "end" ); }
		svg.append( label );
	}
	for ( const room of rooms ) {
		const way = stepTo[ room.x + "," + room.y ];
		const box = svgNode( "rect", {
			class: "room" + ( room.seen ? "" : " fog" ) + ( room.here ? " here" : "" ) + ( way ? " near" : "" ),
			x: room.x * CELL - BOX / 2, y: room.y * CELL - BOX / 2, width: BOX, height: BOX, rx: 4
		} );
		const title = room.seen ? room.name : "Somewhere you have not been";
		hint( box, title + ( way ? ": click to walk " + way : "" ), room.here ? title + ". You are here." : way ? "" : title + ". Not next to you: walk there a room at a time." );
		if ( way ) { box.addEventListener( "click", () => act( way ) ); }
		svg.append( box );
		const mark = room.up && room.down ? "↕" : room.up ? "↑" : room.down ? "↓" : "";
		if ( mark ) { svg.append( svgNode( "text", { class: "mark" + ( room.here ? " on" : "" ), x: room.x * CELL, y: room.y * CELL + 4 }, mark ) ); }
	}
}

function setStatus( state, text ) {
	el( "status" ).dataset.state = state;
	el( "status" ).textContent = text;
	el( "banner" ).hidden = state !== "disconnected" && state !== "waiting";
	el( "banner-text" ).textContent = state === "waiting" ? "The connection was lost. Trying to get you back…" : "You are disconnected.";
}

function submit( line ) {
	if ( resuming || !socket || socket.readyState !== WebSocket.OPEN ) { return; }
	if ( !masked ) {
		append( '<span class="echo">' + escapeHtml( el( "prompt" ).textContent + line ) + "</span>" );
		if ( line.trim() && history[ history.length - 1 ] !== line ) {
			history.push( line );
			if ( history.length > HISTORY_MAX ) { history.shift(); }
		}
	}
	historyAt = history.length;
	output.scrollTop = output.scrollHeight;
	socket.send( JSON.stringify( [ { t: "cmd", d: line } ] ) );
}

function connect() {
	clearTimeout( retryTimer );
	if ( socket && socket.readyState <= WebSocket.OPEN ) { return; }
	const resume = readResume();
	const mine = new WebSocket( ( location.protocol === "https:" ? "wss://" : "ws://" ) + location.host + "/ws" );
	socket = mine;
	resuming = !!resume;
	held = [];
	setStatus( "connecting", resume ? "Reconnecting…" : "Connecting…" );
	mine.onopen = () => {
		if ( !resume ) { setStatus( "connected", "Connected" ); }
		const hello = { client: "web", version: "1", supports: [ "Char.Vitals", "Room.Info", "Char.Status", "Char.Affects", "Room.Map", "Session.Resume" ] };
		if ( resume ) { hello.resume = resume.token; }
		mine.send( JSON.stringify( [ { t: "hello", d: hello } ] ) );
		input.focus();
	};
	mine.onmessage = ( event ) => {
		let messages;
		try { messages = JSON.parse( event.data ); } catch ( e ) { return; }
		if ( !Array.isArray( messages ) ) { return; }
		for ( const message of messages ) {
			const handler = message && handlers[ message.t ];
			if ( handler ) { handler( message.d ); }
		}
	};
	mine.onclose = () => { if ( socket === mine ) { lost(); } };
}

function lost() {
	socket = null;
	// What was held back unanswered is why the server closed: say it.
	for ( const text of held ) { append( ansiToHtml( String( text ) ) ); }
	held = [];
	resuming = false;
	input.value = "";
	setMask( false );
	el( "prompt" ).textContent = "";
	for ( const button of el( "compass" ).querySelectorAll( "button" ) ) { button.disabled = true; }
	showEffects( [] );
	drawMap( null );
	const resume = readResume();
	if ( !lostAt ) {
		lostAt = Date.now();
		append( '<span class="system">*** ' + ( resume ? "Connection lost" : "Disconnected" ) + " ***</span>" );
	}
	// Away longer than the token lasts still gets one try, to be told so.
	if ( !resume || ( tries > 0 && Date.now() - lostAt > resume.seconds * 1000 ) ) {
		lostAt = 0;
		tries = 0;
		setStatus( "disconnected", "Disconnected" );
		return;
	}
	setStatus( "waiting", "Reconnecting…" );
	retryTimer = setTimeout( connect, RETRY_SECONDS[ Math.min( tries++, RETRY_SECONDS.length - 1 ) ] * 1000 );
}

function retryNow() {
	if ( !socket && readResume() ) { connect(); }
}

// A computer that slept wakes with a socket that looks open and is not, and
// may take minutes to find out. The server gave it up after one.
let lastBeat = Date.now();
setInterval( () => {
	const slept = Date.now() - lastBeat > ASLEEP_MS;
	lastBeat = Date.now();
	if ( slept && socket && readResume() ) {
		const stale = socket;
		socket = null;
		stale.onclose = null;
		stale.close();
		lost();
		connect();
	}
}, 5000 );
window.addEventListener( "online", retryNow );
document.addEventListener( "visibilitychange", () => { if ( !document.hidden ) { retryNow(); } } );

input.addEventListener( "keydown", ( event ) => {
	if ( event.key === "Enter" ) {
		const line = input.value;
		input.value = "";
		submit( line );
	} else if ( event.key === "ArrowUp" && !masked ) {
		event.preventDefault();
		if ( historyAt > 0 ) { input.value = history[ --historyAt ]; }
	} else if ( event.key === "ArrowDown" && !masked ) {
		event.preventDefault();
		historyAt = Math.min( history.length, historyAt + 1 );
		input.value = history[ historyAt ] || "";
	}
} );

el( "reconnect" ).addEventListener( "click", connect );
el( "compass" ).addEventListener( "click", ( event ) => {
	const direction = event.target.dataset && event.target.dataset.dir;
	if ( direction && !event.target.disabled && !masked ) {
		submit( direction );
		input.focus();
	}
} );
document.addEventListener( "click", ( event ) => {
	if ( !window.getSelection().toString() && event.target.tagName !== "BUTTON" ) { input.focus(); }
} );

connect();
