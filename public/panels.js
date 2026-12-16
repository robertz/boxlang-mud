"use strict";

/*
 * The panels beside the story. Each shows what the server last sent, and
 * each button sends the line the server gave it, as if it had been typed.
 * Names are written by players and area files: textContent only.
 */

const CHAT_MAX = 200;
const KIND_MARK = { person: "●", monster: "◆", player: "★", thing: "▪" };
const NEWS = { offer: [ "!", "Has work for you" ], ready: [ "?", "Is waiting to hear from you" ] };

function make( tag, className, text ) {
	const node = document.createElement( tag );
	if ( className ) { node.className = className; }
	if ( text !== undefined ) { node.textContent = text; }
	return node;
}

function actButton( data, about ) {
	const button = make( "button", "", data.label );
	button.type = "button";
	button.title = data.line;
	if ( about ) { button.setAttribute( "aria-label", data.label + ", " + about ); }
	button.addEventListener( "click", () => act( data.line ) );
	return button;
}

function buttonsFor( data ) {
	const row = make( "span", "buttons" );
	row.append( ...( data.buttons || [] ).map( ( one ) => actButton( one, data.name ) ) );
	return row;
}

function showHere( rows ) {
	document.getElementById( "here" ).replaceChildren( ...rows.map( ( data ) => {
		const row = make( "li", data.kind );
		const mark = make( "span", "mark", KIND_MARK[ data.kind ] || "" );
		mark.setAttribute( "aria-hidden", "true" );
		const name = make( "span", "name", data.name );
		if ( NEWS[ data.news ] ) {
			const news = make( "span", "news", NEWS[ data.news ][ 0 ] );
			news.title = NEWS[ data.news ][ 1 ];
			name.append( " ", news );
		}
		if ( data.state ) { name.append( " ", make( "span", "dim", data.state ) ); }
		row.append( mark, name, buttonsFor( data ) );
		return row;
	} ) );
	document.getElementById( "here-none" ).hidden = rows.length > 0;
}

function showFoe( foe ) {
	const fighting = !!( foe && foe.name );
	document.getElementById( "foe" ).hidden = !fighting;
	if ( fighting ) {
		document.getElementById( "foe-name" ).textContent = foe.name;
		document.getElementById( "foe-text" ).textContent = foe.percent + "%";
		document.getElementById( "foe-bar" ).style.width = foe.percent + "%";
	}
}

// Rows are drawn afresh at every change, so which were open is kept here.
const opened = new Set();

function thingRow( data, label ) {
	const row = make( "details", "thing" );
	const key = label + data.name;
	const head = make( "summary" );
	head.append( make( "span", "name", data.name + ( data.count > 1 ? " (" + data.count + ")" : "" ) ) );
	if ( data.about ) { head.append( " ", make( "span", "dim", data.about ) ); }
	row.open = opened.has( key );
	row.addEventListener( "toggle", () => { if ( row.open ) { opened.add( key ); } else { opened.delete( key ); } } );
	row.append( head );
	if ( data.description ) { row.append( make( "p", "dim", data.description ) ); }
	row.append( buttonsFor( data ) );
	return row;
}

function showItems( items ) {
	const pack = document.getElementById( "panel-pack" );
	pack.replaceChildren(
		make( "p", "purse", items.gold === 1 ? "1 gold coin" : items.gold.toLocaleString() + " gold coins" ),
		...items.pack.map( ( data ) => thingRow( data, "pack:" ) )
	);
	if ( !items.pack.length ) { pack.append( make( "p", "dim", "You are carrying nothing." ) ); }
	document.getElementById( "panel-gear" ).replaceChildren( ...items.gear.map( ( data ) => {
		const row = make( "div", "slot" );
		row.append( make( "span", "place", data.place ), data.name ? thingRow( data, "gear:" ) : make( "span", "dim", "nothing" ) );
		return row;
	} ) );
}

function showQuests( quests ) {
	const panel = document.getElementById( "panel-quests" );
	panel.replaceChildren( ...quests.map( ( quest ) => {
		const row = make( "div", "quest" );
		const done = quest.so >= quest.count;
		const bar = make( "div", "bar" );
		const fill = make( "div", "fill quest" );
		fill.style.width = Math.min( 100, quest.so / quest.count * 100 ) + "%";
		bar.append( fill );
		row.append( make( "p", "name", quest.name ), make( "p", "", quest.goal ), bar );
		row.append( make( "p", done ? "ready" : "dim", done ? "Done: go back to " + quest.back : quest.so + " of " + quest.count + ", for " + quest.back ) );
		return row;
	} ) );
	if ( !quests.length ) { panel.append( make( "p", "dim", "You have no quests. Look for someone marked ! under Here." ) ); }
}

let mana = 0;

function setMana( now ) {
	mana = now;
	for ( const button of document.getElementById( "actions" ).children ) {
		button.disabled = Number( button.dataset.mana ) > mana;
	}
}

function showActions( rows ) {
	document.getElementById( "actions" ).replaceChildren( ...rows.map( ( data ) => {
		const button = actButton( data );
		button.dataset.mana = data.mana;
		if ( data.mana ) { button.append( " ", make( "span", "cost", data.mana ) ); }
		return button;
	} ) );
	setMana( mana );
}

function showChat( said ) {
	const panel = document.getElementById( "panel-chat" );
	const pinned = panel.hidden || panel.scrollHeight - panel.scrollTop - panel.clientHeight < 40;
	panel.append( make( "p", "said " + said.kind, said.text ) );
	while ( panel.childElementCount > CHAT_MAX ) { panel.firstElementChild.remove(); }
	if ( pinned ) { panel.scrollTop = panel.scrollHeight; }
	if ( panel.hidden ) { document.getElementById( "chat-new" ).hidden = false; }
}

// What was said stays: it is still true when the connection comes back.
function clearPanels() {
	showHere( [] );
	showFoe( null );
	showActions( [] );
}

const tabs = [ ...document.querySelectorAll( "[role=tab]" ) ];

function openTab( chosen ) {
	for ( const tab of tabs ) {
		const on = tab === chosen;
		const panel = document.getElementById( tab.getAttribute( "aria-controls" ) );
		tab.setAttribute( "aria-selected", on );
		tab.tabIndex = on ? 0 : -1;
		panel.hidden = !on;
		if ( on && tab.id === "tab-chat" ) {
			document.getElementById( "chat-new" ).hidden = true;
			panel.scrollTop = panel.scrollHeight;
		}
	}
}

for ( const tab of tabs ) {
	tab.addEventListener( "click", () => openTab( tab ) );
	tab.addEventListener( "keydown", ( event ) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[ event.key ];
		if ( step ) {
			const next = tabs[ ( tabs.indexOf( tab ) + step + tabs.length ) % tabs.length ];
			openTab( next );
			next.focus();
		}
	} );
}
