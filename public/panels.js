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

// A phone has no room for the list, so each name is a button that opens
// its own. The one open stays open while it is still there.
let nearRows = [];
let nearOpen = "";

function showNear() {
	const rows = nearRows.filter( ( data ) => data.buttons.length );
	if ( goods.length ) {
		rows.push( { key: "shop", name: "For sale", buttons: goods.map( ( data ) => ( { label: data.name + ", " + data.price, line: data.buttons[ 0 ].line, price: data.price } ) ) } );
	}
	const open = rows.find( ( data ) => data.key === nearOpen );
	document.getElementById( "near" ).replaceChildren( ...rows.map( ( data ) => {
		const button = make( "button", data.kind, data.name + ( data.news ? " " + NEWS[ data.news ][ 0 ] : "" ) );
		button.type = "button";
		button.setAttribute( "aria-expanded", data === open );
		button.addEventListener( "click", () => {
			nearOpen = nearOpen === data.key ? "" : data.key;
			showNear();
		} );
		return button;
	} ) );
	document.getElementById( "near-buttons" ).replaceChildren( ...( open ? open.buttons : [] ).map( ( one ) => {
		const button = actButton( one, open.name );
		button.disabled = one.price > gold;
		return button;
	} ) );
}

function showHere( rows ) {
	const met = {};
	nearRows = rows.map( ( data ) => {
		const nth = met[ data.name ] = ( met[ data.name ] || 0 ) + 1;
		return { ...data, key: data.kind + ":" + data.name + ":" + nth };
	} );
	showNear();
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

// A fight in a tab nobody is looking at blinks the tab's icon red, so
// that it can be seen from another tab. Browsers slow the timers of a
// hidden page to about one a second, which is the pace wanted anyway.
let inFight = false;
let blinkTimer = null;

function setIcon( red ) {
	document.querySelector( 'link[rel="icon"]' ).href = red ? "favicon-red.svg" : "favicon.svg";
}

function setAlarm( fighting ) {
	inFight = fighting;
	const wanted = inFight && document.hidden;
	if ( wanted && !blinkTimer ) {
		let red = true;
		setIcon( red );
		blinkTimer = setInterval( () => { red = !red; setIcon( red ); }, 1000 );
	} else if ( !wanted && blinkTimer ) {
		clearInterval( blinkTimer );
		blinkTimer = null;
		setIcon( false );
	}
}

document.addEventListener( "visibilitychange", () => setAlarm( inFight ) );

function showFoe( foe ) {
	const fighting = !!( foe && foe.name );
	setAlarm( fighting );
	document.getElementById( "foe" ).hidden = !fighting;
	if ( fighting ) {
		document.getElementById( "foe-name" ).textContent = foe.name;
		document.getElementById( "foe-text" ).textContent = foe.percent + "%";
		document.getElementById( "foe-bar" ).style.width = foe.percent + "%";
	}
	// The rest of the fight goes underneath, fainter, so the one being hit stands out.
	document.getElementById( "foe-others" ).replaceChildren( ...( fighting && foe.others || [] ).flatMap( ( other ) => {
		const bar = make( "div", "bar" );
		const fill = make( "div", "fill hp" );
		fill.style.width = other.percent + "%";
		bar.append( fill );
		return [ make( "span", "foe-name", other.name ), bar, make( "span", "value", other.percent + "%" ) ];
	} ) );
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

let gold = 0;
let goods = [];

function showShop( shop ) {
	goods = ( shop && shop.goods ) || [];
	const tab = document.getElementById( "tab-shop" );
	const panel = document.getElementById( "panel-shop" );
	if ( !goods.length && tab.getAttribute( "aria-selected" ) === "true" ) { openTab( document.getElementById( "tab-pack" ) ); }
	tab.hidden = !goods.length;
	panel.replaceChildren( ...goods.map( ( data ) => {
		const row = thingRow( data, "shop:" );
		row.querySelector( "summary" ).append( " ", make( "span", "price", data.price + " gold" ) );
		return row;
	} ) );
	if ( goods.length ) { panel.prepend( make( "p", "purse" ) ); }
	markPrices();
	showNear();
}

// What costs more than they have cannot be pressed.
function markPrices() {
	const panel = document.getElementById( "panel-shop" );
	const rows = panel.querySelectorAll( ".thing" );
	goods.forEach( ( data, i ) => {
		rows[ i ].classList.toggle( "dear", data.price > gold );
		data.buttons.forEach( ( one, n ) => {
			const many = /^buy (\d+) /.exec( one.line );
			if ( one.line.startsWith( "buy " ) ) {
				rows[ i ].querySelectorAll( ".buttons button" )[ n ].disabled = data.price * ( many ? Number( many[ 1 ] ) : 1 ) > gold;
			}
		} );
	} );
	const purse = panel.querySelector( ".purse" );
	if ( purse ) { purse.textContent = "You have " + coins( gold ); }
}

function coins( count ) {
	return count === 1 ? "1 gold coin" : count.toLocaleString() + " gold coins";
}

function showItems( items ) {
	gold = items.gold;
	document.getElementById( "gold-text" ).textContent = gold.toLocaleString() + " gold";
	markPrices();
	showNear();
	const pack = document.getElementById( "panel-pack" );
	pack.replaceChildren(
		make( "p", "purse", coins( gold ) ),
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
	let area = "";
	panel.replaceChildren( ...quests.flatMap( ( quest ) => {
		const heading = quest.area === area ? [] : [ make( "h3", "quest-area", quest.area ) ];
		area = quest.area;
		const row = make( "div", "quest" );
		const done = quest.so >= quest.count;
		const bar = make( "div", "bar" );
		const fill = make( "div", "fill quest" );
		fill.style.width = Math.min( 100, quest.so / quest.count * 100 ) + "%";
		bar.append( fill );
		row.append( make( "p", "name", quest.name ), make( "p", "giver", "For " + quest.back ), make( "p", "", quest.goal ), bar );
		row.append( make( "p", done ? "ready" : "dim", done ? "Done: go back to " + quest.back : quest.so + " of " + quest.count ) );
		return [ ...heading, row ];
	} ) );
	if ( !quests.length ) { panel.append( make( "p", "dim", "You have no quests. Look for someone marked ! under Here." ) ); }
}

let mana = 0;

function setMana( now ) {
	mana = now;
	markActions();
}

let atWork = [];

// A button waits for mana, or for what its last use left to wear off.
function markActions( effects ) {
	atWork = effects || atWork;
	for ( const button of document.getElementById( "actions" ).children ) {
		const after = button.dataset.after;
		button.disabled = !!after || Number( button.dataset.mana ) > mana;
		if ( after ) {
			const effect = atWork.find( ( one ) => one.name === after );
			const seconds = effect ? Math.max( 0, Math.ceil( ( effect.until - Date.now() ) / 1000 ) ) : 0;
			button.querySelector( ".left" ).textContent = seconds ? seconds + "s" : "";
		}
	}
}

let waitTimer = 0;

// A skill or spell holds up whatever is typed or pressed next. It is still
// taken, and runs when the bar is empty, so nothing here is disabled.
function showWait( wait ) {
	const bar = document.getElementById( "wait" );
	const ms = wait ? wait.ms : 0;
	clearTimeout( waitTimer );
	bar.getAnimations().forEach( ( one ) => one.cancel() );
	document.getElementById( "actions" ).classList.toggle( "waiting", ms > 0 );
	if ( ms > 0 ) {
		bar.animate( [ { transform: "scaleX( 1 )" }, { transform: "scaleX( 0 )" } ], { duration: ms } );
		waitTimer = setTimeout( () => showWait( null ), ms );
	}
}

function showActions( rows ) {
	document.getElementById( "actions" ).replaceChildren( ...rows.map( ( data ) => {
		const button = actButton( data );
		button.dataset.mana = data.mana;
		button.dataset.after = data.after;
		if ( data.mana ) { button.append( " ", make( "span", "cost", data.mana ) ); }
		if ( data.after ) { button.append( " ", make( "span", "left" ) ); }
		return button;
	} ) );
	markActions();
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
	showShop( null );
	showWait( null );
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
			const shown = tabs.filter( ( one ) => !one.hidden );
			const next = shown[ ( shown.indexOf( tab ) + step + shown.length ) % shown.length ];
			openTab( next );
			next.focus();
		}
	} );
}
