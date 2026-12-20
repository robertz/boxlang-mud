"use strict";

/*
 * The map: the rooms the server says this character knows, drawn with the
 * character at 0,0. Click a room beside you to walk there, or a door beside
 * you to work it; drag to look around. client.js supplies act().
 */

const STEP = { north: [ 0, -1 ], east: [ 1, 0 ], south: [ 0, 1 ], west: [ -1, 0 ] };
const BACK = { north: "south", east: "west", south: "north", west: "east" };
const ARROWS = { north: "↑ North", east: "→ East", south: "↓ South", west: "← West", up: "⤒ Up", down: "⤓ Down" };
const CELL = 46;
const BOX = 26;
const AWAY_LABEL_CELLS = 2.5;
const ZOOM_MIN = 0.3;
const ZOOM_MAX = 2.5;
const ZOOM_STEP = 1.25;
const DRAG_PX = 5;
const ZOOM_KEY = "mud.zoom";

const mapSvg = document.getElementById( "map" );
const view = { x: 0, y: 0, zoom: 1, room: "", bounds: null };
let exits = {};
let dragged = false;

try { view.zoom = clampZoom( Number( localStorage.getItem( ZOOM_KEY ) ) || 1 ); } catch ( e ) { /* storage turned off */ }

function clampZoom( zoom ) {
	return Math.max( ZOOM_MIN, Math.min( ZOOM_MAX, zoom ) );
}

function svgNode( tag, attributes, text ) {
	const node = document.createElementNS( "http://www.w3.org/2000/svg", tag );
	for ( const name in attributes ) { node.setAttribute( name, attributes[ name ] ); }
	if ( text !== undefined ) { node.textContent = text; }
	return node;
}

// The label sits just above what it names, kept inside the card.
function showTip( node, text ) {
	const tip = document.getElementById( "map-tip" );
	const card = tip.parentElement.getBoundingClientRect();
	const at = node.getBoundingClientRect();
	tip.textContent = text;
	tip.hidden = false;
	const left = at.left + at.width / 2 - card.left - tip.offsetWidth / 2;
	tip.style.left = Math.max( 6, Math.min( card.width - tip.offsetWidth - 6, left ) ) + "px";
	tip.style.top = Math.max( 6, at.top - card.top - tip.offsetHeight - 6 ) + "px";
}

function hideTip() {
	document.getElementById( "map-tip" ).hidden = true;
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

function placeMap() {
	const wide = mapSvg.clientWidth / view.zoom;
	const high = mapSvg.clientHeight / view.zoom;
	if ( wide && high ) {
		mapSvg.setAttribute( "viewBox", [ view.x - wide / 2, view.y - high / 2, wide, high ].join( " " ) );
	}
}

function zoomTo( zoom ) {
	view.zoom = clampZoom( zoom );
	try { localStorage.setItem( ZOOM_KEY, view.zoom ); } catch ( e ) { /* storage turned off */ }
	hideTip();
	placeMap();
}

function fitMap() {
	if ( !view.bounds ) { return; }
	const { left, top, right, bottom } = view.bounds;
	view.x = ( left + right ) / 2;
	view.y = ( top + bottom ) / 2;
	zoomTo( Math.min( 1.5, mapSvg.clientWidth / ( right - left ), mapSvg.clientHeight / ( bottom - top ) ) );
}

function centreMap() {
	view.x = 0;
	view.y = 0;
	hideTip();
	placeMap();
}

// What a mouse clicks, a keyboard can reach.
function pressable( node, label, line ) {
	node.setAttribute( "role", "button" );
	node.setAttribute( "tabindex", "0" );
	node.setAttribute( "aria-label", label );
	node.addEventListener( "click", () => act( line ) );
	node.addEventListener( "keydown", ( event ) => {
		if ( event.key === "Enter" || event.key === " " ) {
			event.preventDefault();
			act( line );
		}
	} );
}

// The server lays the rooms out around the character, so moving starts the
// view again at the middle; a door that opens does not.
function enterRoom( id, ways ) {
	if ( id !== view.room ) {
		view.x = 0;
		view.y = 0;
	}
	view.room = id;
	exits = ways || {};
}

const POINT_SIGNS = { ready: "?", quest: "!", task: "x", shop: "$", guild: "G", vault: "V", board: "J", waystone: "W" };

function drawMap( map ) {
	mapSvg.replaceChildren();
	hideTip();
	const rooms = ( map && map.rooms ) || [];
	view.bounds = null;
	if ( !rooms.length ) {
		showWays( Object.keys( exits ) );
		return;
	}
	const links = ( map.links || [] ).filter( ( link ) => link.way in STEP );
	const away = ( map.away || [] ).filter( ( exit ) => exit.way in STEP );
	// An area's name runs sideways, so a way out east or west needs more room than one north or south.
	const ends = away.map( ( exit ) => ( { x: exit.x + STEP[ exit.way ][ 0 ] * AWAY_LABEL_CELLS, y: exit.y + STEP[ exit.way ][ 1 ] } ) );
	const xs = rooms.concat( ends ).map( ( spot ) => spot.x * CELL );
	const ys = rooms.concat( ends ).map( ( spot ) => spot.y * CELL );
	view.bounds = { left: Math.min( ...xs ) - CELL, right: Math.max( ...xs ) + CELL, top: Math.min( ...ys ) - CELL, bottom: Math.max( ...ys ) + CELL };
	const stepTo = {};
	const reached = new Set();
	for ( const link of links ) {
		const [ dx, dy ] = STEP[ link.way ];
		const farX = link.x + dx;
		const farY = link.y + dy;
		const fromHere = link.x === 0 && link.y === 0;
		const toHere = farX === 0 && farY === 0;
		if ( fromHere && link.way in exits ) { stepTo[ farX + "," + farY ] = link.way; }
		if ( toHere && BACK[ link.way ] in exits ) { stepTo[ link.x + "," + link.y ] = BACK[ link.way ]; }
		mapSvg.append( svgNode( "line", { class: "link" + ( link.fog ? " fog" : "" ), x1: link.x * CELL, y1: link.y * CELL, x2: farX * CELL, y2: farY * CELL } ) );
		if ( link.door ) {
			const beside = fromHere || toHere;
			const closed = link.door === "closed";
			const across = link.way === "south";
			const x = ( link.x + farX ) / 2 * CELL;
			const y = ( link.y + farY ) / 2 * CELL;
			const reach = { x1: x - ( across ? 11 : 0 ), y1: y - ( across ? 0 : 11 ), x2: x + ( across ? 11 : 0 ), y2: y + ( across ? 0 : 11 ) };
			const door = svgNode( "g", { class: "door" + ( closed ? "" : " open" ) + ( beside ? " near" : "" ) } );
			// The bar is thin; the clear one over it is what a finger can hit.
			door.append( svgNode( "line", reach ), svgNode( "line", { class: "grip", ...reach } ) );
			hint( door, "A door, " + link.door + ( beside ? ": click to " + ( closed ? "open" : "close" ) + " it" : "" ), beside ? "" : "A door, " + link.door + ". You have to be beside it." );
			if ( beside ) {
				const way = fromHere ? link.way : BACK[ link.way ];
				const verb = closed ? "open" : "close";
				pressable( door, verb + " the door " + way, verb + " " + way );
			}
			mapSvg.append( door );
		}
	}
	for ( const exit of away ) {
		const [ dx, dy ] = STEP[ exit.way ];
		const near = exit.x === 0 && exit.y === 0 && exit.way in exits;
		mapSvg.append( svgNode( "line", { class: "link fog", x1: exit.x * CELL, y1: exit.y * CELL, x2: ( exit.x + dx * 0.7 ) * CELL, y2: ( exit.y + dy * 0.7 ) * CELL } ) );
		const label = svgNode( "text", { class: "away" + ( near ? " near" : "" ), x: ( exit.x + dx * 0.78 ) * CELL + ( dx ? 0 : 6 ), y: ( exit.y + dy * 0.78 ) * CELL + 4 }, exit.area );
		if ( dx ) { label.setAttribute( "text-anchor", dx > 0 ? "start" : "end" ); }
		if ( near ) {
			reached.add( exit.way );
			hint( label, exit.area + ": click to walk " + exit.way );
			pressable( label, "walk " + exit.way + " to " + exit.area, exit.way );
		}
		mapSvg.append( label );
	}
	for ( const room of rooms ) {
		const way = stepTo[ room.x + "," + room.y ];
		const box = svgNode( "rect", {
			class: "room" + ( room.seen ? "" : " fog" ) + ( room.here ? " here" : "" ) + ( way ? " near" : "" ),
			x: room.x * CELL - BOX / 2, y: room.y * CELL - BOX / 2, width: BOX, height: BOX, rx: 6
		} );
		const marks = room.marks || [];
		const title = ( room.seen ? room.name : "Somewhere you have not been" ) + ( marks.length ? " (" + marks.map( ( one ) => one.text ).join( ", " ) + ")" : "" );
		hint( box, title + ( way ? ": click to walk " + way : "" ), room.here ? title + ". You are here." : way ? "" : title + ". Not next to you: walk there a room at a time." );
		if ( way ) {
			reached.add( way );
			pressable( box, "walk " + way + " to " + ( room.seen ? room.name : "somewhere new" ), way );
		}
		mapSvg.append( box );
		const mark = room.up && room.down ? "↕" : room.up ? "↑" : room.down ? "↓" : "";
		if ( mark ) { mapSvg.append( svgNode( "text", { class: "mark" + ( room.here ? " on" : "" ), x: room.x * CELL, y: room.y * CELL + 5 }, mark ) ); }
		// One badge a room, for the first kind the page has a sign for: the engine lists the most pressing first.
		const point = marks.find( ( one ) => one.kind in POINT_SIGNS );
		if ( point ) {
			const at = { x: room.x * CELL + BOX / 2 - 2, y: room.y * CELL - BOX / 2 + 2 };
			mapSvg.append( svgNode( "circle", { class: "point " + point.kind, cx: at.x, cy: at.y, r: 7 } ) );
			mapSvg.append( svgNode( "text", { class: "point-sign", x: at.x, y: at.y + 3.5 }, POINT_SIGNS[ point.kind ] ) );
		}
	}
	showWays( Object.keys( exits ).filter( ( way ) => !reached.has( way ) ) );
	placeMap();
}

function wayButton( way ) {
	const button = document.createElement( "button" );
	button.type = "button";
	button.textContent = ARROWS[ way ] || way;
	button.addEventListener( "click", () => act( way ) );
	return button;
}

// Up, down, and any way the map has no tile for.
function showWays( left ) {
	document.getElementById( "ways" ).replaceChildren( ...left.map( wayButton ) );
	document.getElementById( "exits" ).replaceChildren( ...Object.keys( ARROWS ).filter( ( way ) => way in exits ).map( wayButton ) );
}

const drag = { id: null, x: 0, y: 0 };

mapSvg.addEventListener( "pointerdown", ( event ) => {
	dragged = false;
	if ( event.button === 0 && event.isPrimary ) { Object.assign( drag, { id: event.pointerId, x: event.clientX, y: event.clientY } ); }
} );
mapSvg.addEventListener( "pointermove", ( event ) => {
	if ( event.pointerId !== drag.id ) { return; }
	const dx = event.clientX - drag.x;
	const dy = event.clientY - drag.y;
	if ( !dragged ) {
		if ( Math.hypot( dx, dy ) < DRAG_PX ) { return; }
		dragged = true;
		// Taken only now: taken at once, every click would land on the map and not the tile.
		mapSvg.setPointerCapture( event.pointerId );
		mapSvg.classList.add( "dragging" );
		hideTip();
	}
	view.x -= dx / view.zoom;
	view.y -= dy / view.zoom;
	drag.x = event.clientX;
	drag.y = event.clientY;
	placeMap();
} );
for ( const over of [ "pointerup", "pointercancel" ] ) {
	mapSvg.addEventListener( over, () => {
		drag.id = null;
		mapSvg.classList.remove( "dragging" );
	} );
}
// The click that ends a drag is not a step.
mapSvg.addEventListener( "click", ( event ) => {
	if ( dragged ) {
		dragged = false;
		event.stopPropagation();
	}
}, true );
mapSvg.addEventListener( "wheel", ( event ) => {
	event.preventDefault();
	zoomTo( view.zoom * Math.exp( -Math.max( -60, Math.min( 60, event.deltaY ) ) / 200 ) );
}, { passive: false } );

for ( const [ id, work ] of Object.entries( {
	"zoom-in": () => zoomTo( view.zoom * ZOOM_STEP ),
	"zoom-out": () => zoomTo( view.zoom / ZOOM_STEP ),
	"zoom-fit": fitMap,
	"zoom-here": centreMap
} ) ) {
	document.getElementById( id ).addEventListener( "click", work );
}
new ResizeObserver( placeMap ).observe( mapSvg );
