/** Where a thing stands across, in its module's units. */
export type Abscissa = { x: number };

/** Where a thing stands down or up, in its module's units. */
export type Ordinate = { y: number };

export type Point = Abscissa & Ordinate;

/** How far a thing leans off true in its plane: a plaque on its cords, a stem at a station along it. */
export type WithTilt = { tilt: number };

/** Where a thing stands, in whatever space `P` names. */
export type Placed<P> = { at: P };

/** Where a pointer is in the browser's viewport, in CSS pixels, as the DOM reports it. */
export type ClientPoint = { clientX: number; clientY: number };

/** Where a thing's top edge stands, in its module's units. */
export type Topped = { top: number };

/** Where a thing's left edge stands, in its module's units. */
export type Lefted = { left: number };

/** Where a box's top-left corner stands. */
export type Cornered = Topped & Lefted;

/** How long a square's side is, in its module's units. */
export type WithSide = { side: number };

/** A square: where its top-left corner stands, and its side. */
export type Square = Cornered & WithSide;

/** How wide a thing is, in its module's units. */
export type Wide = { across: number };

/** How far a thing reaches, in its module's units. */
export type Reach = { reach: number };

/** Where a thing stands along a line, signed, in its module's units. */
export type WithAlong = { along: number };

/** How fast a thing goes, in its module's units a second. */
export type WithSpeed = { speed: number };

/** Which column a thing is in, of a grid's or a track's. */
export type WithColumn = { column: number };

/** Which of a numbered lot a way starts from: a worm's mushroom, a wire's neuron. */
export type WithSource = { source: number };

/** How steeply a thing rises or falls, per unit it runs. */
export type Sloped = { slope: number };

/** Where a thing's middle is, on the plane unless `P` names another space. */
export type Centred<P = Point> = { centre: P };

/** How many times its laid-out size a thing is drawn. */
export type Zooming = { zoom: number };

/** A point on the screen, and how many times its laid-out size a thing there is drawn. */
export type Zoomed = Point & Zooming;

/** How big a thing stands against its module's unit: px per size, room sides per person. */
export type Scaling = { scale: number };

/** A row-major grid's extent: cell `(i, j)` at `j * columns + i`. */
export type Gridded = { columns: number; rows: number };

/** How far from the eye a thing on the plane stands. */
export type Distant = { distance: number };
