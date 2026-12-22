"use strict";

const HISTORY_MAX = 50;
const SCROLLBACK_MAX = 2000;
const COLUMNS = /^ {1,}\S|[^\s.!?] {2,}\S/m;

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
	let tag = "";
	for ( let i = 0; i < parts.length; i++ ) {
		if ( i % 2 === 0 ) {
			const piece = parts[ i ].replace( /\x1b\[[0-9;?]*[A-Za-z]|\x1b/g, "" );
			// No span crosses a line end, so that a table can be cut into its lines.
			html += open ? piece.replace( /\n/g, "</span>\n" + tag ) : piece;
			continue;
		}
		for ( const code of ( parts[ i ] || "0" ).split( ";" ).map( Number ) ) {
			if ( code === 0 ) { bold = false; colour = ""; }
			else if ( code === 1 ) { bold = true; }
			else if ( ( code >= 30 && code <= 37 ) || ( code >= 90 && code <= 97 ) ) { colour = "c" + code; }
		}
		if ( open ) { html += "</span>"; open = false; }
		const classes = [ bold ? "b" : "", colour ].filter( Boolean ).join( " " );
		if ( classes ) { tag = '<span class="' + classes + '">'; html += tag; open = true; }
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

// The bars and buttons under the story come and go, which changes its height:
// a reader at the end is kept there, one who has scrolled back is left alone.
let atEnd = true;
let height = output.clientHeight;
output.addEventListener( "scroll", () => {
	// A scroll event arrives late. If the story has changed height since, it
	// would be measured against the new height and read as scrolling back.
	if ( output.clientHeight !== height ) { return; }
	atEnd = output.scrollHeight - output.scrollTop - output.clientHeight < 40;
} );
new ResizeObserver( () => {
	height = output.clientHeight;
	if ( atEnd ) { output.scrollTop = output.scrollHeight; }
} ).observe( output );

// A row too long for the page goes on further in, under its own start.
function tableLine( html ) {
	const row = document.createElement( "div" );
	row.innerHTML = html;
	if ( COLUMNS.test( row.textContent ) ) {
		row.className = "row";
		row.style.setProperty( "--in", row.textContent.search( /\S/ ) + 4 + "ch" );
	}
	return row;
}

function append( html ) {
	const line = document.createElement( "div" );
	line.innerHTML = html;
	// Lists and maps are laid out in columns, which need letters of one width.
	if ( COLUMNS.test( line.textContent ) ) {
		line.className = "columns";
		line.replaceChildren( ...html.split( "\n" ).map( tableLine ) );
	}
	output.appendChild( line );
	while ( output.childElementCount > SCROLLBACK_MAX ) {
		output.firstElementChild.remove();
	}
	if ( atEnd ) {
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
			setPlaying( false );
			if ( answered ) { append( '<span class="system">*** Please log in again ***</span>' ); }
			for ( const text of held ) { append( ansiToHtml( String( text ) ) ); }
		}
		held = [];
		if ( answered ) { setStatus( "connected", "Connected" ); }
	},
	"input": ( d ) => setMask( !!( d && d.mask ) ),
	"Char.Vitals": ( d ) => { setPlaying( true ); setBar( "hp", d.hp, d.maxhp ); setBar( "mp", d.mp, d.maxmp ); setMana( d.mp ); },
	"Char.Status": ( d ) => {
		level = d.level;
		renown = d.renown || 0;
		showWho();
		el( "xp-text" ).textContent = d.span > 0 ? d.tnl + " to go" : d.xp;
		el( "xp-bar" ).style.width = ( d.span > 0 ? Math.max( 0, Math.min( 100, ( 1 - d.tnl / d.span ) * 100 ) ) : 100 ) + "%";
	},
	"Char.Affects": ( d ) => showEffects( Array.isArray( d ) ? d : [] ),
	"Room.Info": ( d ) => {
		el( "room-name" ).textContent = d.name;
		el( "room-area" ).textContent = d.area;
		enterRoom( d.id, d.exits );
	},
	"Room.Map": drawMap,
	"Char.Name": ( d ) => { person = d; showWho(); },
	"Room.Here": showHere,
	"Char.Foe": showFoe,
	"Char.Items": showItems,
	"Char.Quests": showQuests,
	"Char.Actions": showActions,
	"Char.Wait": showWait,
	"Room.Shop": showShop,
	"Comm.Chat": showChat
};

let level = "";
let renown = 0;
let person = null;

function showWho() {
	el( "who" ).textContent = person ? person.name + ", level " + level + " " + person.class + ( renown ? ", renown " + renown : "" ) : "";
}

// Before there is a character there is only the story and a line to type.
function setPlaying( on ) {
	document.body.classList.toggle( "playing", on );
	if ( !on ) {
		setAlarm( false );
		person = null;
		showWho();
		el( "room-name" ).textContent = "";
		el( "room-area" ).textContent = "";
		// The next to log in here may be someone else.
		el( "panel-chat" ).replaceChildren();
		el( "chat-new" ).hidden = true;
	}
}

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
	markActions( effects );
}
setInterval( countDown, 1000 );

// On a phone, focus brings the keyboard up over the story.
const HOVERS = matchMedia( "(hover: hover)" );

function act( line ) {
	if ( !masked ) {
		submit( line );
		if ( HOVERS.matches ) { input.focus(); }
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
		append( '<span class="echo">' + "› " + escapeHtml( line ) + "</span>" );
		if ( line.trim() && history[ history.length - 1 ] !== line ) {
			history.push( line );
			if ( history.length > HISTORY_MAX ) { history.shift(); }
		}
	}
	historyAt = history.length;
	atEnd = true;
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
		const hello = { client: "web", version: "1", supports: [ "Char.Vitals", "Room.Info", "Char.Status", "Char.Affects", "Room.Map", "Session.Resume", "Char.Name", "Room.Here", "Char.Foe", "Char.Items", "Char.Quests", "Char.Actions", "Char.Wait", "Room.Shop", "Comm.Chat" ] };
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
	showEffects( [] );
	enterRoom( "", {} );
	drawMap( null );
	clearPanels();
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
		setPlaying( false );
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
document.addEventListener( "click", ( event ) => {
	if ( !window.getSelection().toString() && !event.target.closest( "button, [role=button], summary" ) ) { input.focus(); }
} );

connect();
