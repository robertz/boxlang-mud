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
	"text": ( d ) => append( ansiToHtml( String( d ) ) ),
	"prompt": ( d ) => { el( "prompt" ).textContent = String( d ); },
	"input": ( d ) => setMask( !!( d && d.mask ) ),
	"Char.Vitals": ( d ) => { setBar( "hp", d.hp, d.maxhp ); setBar( "mp", d.mp, d.maxmp ); },
	"Char.Status": ( d ) => {
		el( "level-text" ).textContent = d.level;
		el( "xp-text" ).textContent = d.span > 0 ? d.tnl + " to go" : d.xp;
		el( "xp-bar" ).style.width = ( d.span > 0 ? Math.max( 0, Math.min( 100, ( 1 - d.tnl / d.span ) * 100 ) ) : 100 ) + "%";
	},
	"Room.Info": ( d ) => {
		el( "room-name" ).textContent = d.name;
		el( "room-area" ).textContent = d.area;
		for ( const button of el( "compass" ).querySelectorAll( "button" ) ) {
			button.disabled = !( d.exits && button.dataset.dir in d.exits );
		}
	}
};

function setStatus( state, text ) {
	el( "status" ).dataset.state = state;
	el( "status" ).textContent = text;
	el( "banner" ).hidden = state !== "disconnected";
}

function submit( line ) {
	if ( !socket || socket.readyState !== WebSocket.OPEN ) { return; }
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
	setStatus( "connecting", "Connecting…" );
	socket = new WebSocket( ( location.protocol === "https:" ? "wss://" : "ws://" ) + location.host + "/ws" );
	socket.onopen = () => {
		setStatus( "connected", "Connected" );
		socket.send( JSON.stringify( [ { t: "hello", d: { client: "web", version: "1", supports: [ "Char.Vitals", "Room.Info", "Char.Status" ] } } ] ) );
		input.focus();
	};
	socket.onmessage = ( event ) => {
		let messages;
		try { messages = JSON.parse( event.data ); } catch ( e ) { return; }
		if ( !Array.isArray( messages ) ) { return; }
		for ( const message of messages ) {
			const handler = message && handlers[ message.t ];
			if ( handler ) { handler( message.d ); }
		}
	};
	socket.onclose = () => {
		input.value = "";
		setMask( false );
		el( "prompt" ).textContent = "";
		setStatus( "disconnected", "Disconnected" );
		for ( const button of el( "compass" ).querySelectorAll( "button" ) ) { button.disabled = true; }
		append( '<span class="system">*** Disconnected ***</span>' );
	};
}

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
