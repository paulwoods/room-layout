# Room Layout

Recording the measured dimensions of the rooms in a house so they can be drawn on screen and exported to CAD.

## Language

**House**:
One property the user has measured, made up of its Floors; each House is kept separately from the others.
_Avoid_: Property, project, building

**Floor**:
One storey of a House, holding the Rooms on that level arranged into a Floor Plan, aligned vertically with the other Floors of the same House.
_Avoid_: Level, storey

**Floor Plan**:
The drawing of one Floor, with each of its Rooms placed in position relative to the others.
_Avoid_: Layout, map, blueprint

**Plan Label**:
The text a Room shows on the Floor Plan: its name, area and Ceiling height if entered, and each Wall's length with a text angle at its midpoint, kept upright for reading.
_Avoid_: Annotation, marker

**Snap**:
What a Room dropped on a Floor Plan does near its neighbours: it moves so its Walls stand a Shared Wall apart from the facing Walls of the Rooms beside it, in up to two directions that are not parallel, as when dropped into a corner between two Rooms; with neighbours on opposite sides, it snaps to the nearer.
_Avoid_: Align, attach, dock

**Fill**:
Making a new Room in a gap between Rooms on a Floor Plan without measuring it: tapping inside the gap finds the nearest facing Wall to the east, north, west and south, and the new Room is the rectangle a Shared Wall inside them, square with the Floor Plan. Every side must be fully backed by neighbouring Walls; a gap open on any side cannot be filled.
_Avoid_: Infill, auto-room, detect room

**Reference Floor**:
Another Floor of the same House shown faintly beneath the Floor Plan being arranged, so its Rooms can be lined up with the storey above or below; it is only a guide and is never changed from there.
_Avoid_: Underlay, overlay, ghost floor

**Room**:
One enclosed space in the house, described by the closed outline of its Walls.
_Avoid_: Space, area, zone

**Locked Room**:
A Room held in place on its Floor Plan: it cannot be moved, rotated, renamed, reshaped or deleted until it is unlocked.
_Avoid_: Frozen, pinned, fixed room

**Split**:
Dividing a closed, unlocked Room in two along a real wall found across it: the new wall stands square off one of its Walls, placed by its near face's distance from that Wall's starting Corner, and runs straight across to the first Wall it meets, becoming a Shared Wall. The original Room keeps the part nearer the starting Corner; the far part becomes a new, named Room with the same Ceiling height. Each Opening and Stub Wall goes with the part it lies in, and a Split that would pass through one is refused.
_Avoid_: Divide, cut, partition

**Wall**:
One straight side of a Room's outline, with a measured length; it stands as a 4.5″ physical wall beyond the outline, a Shared Wall where another Room faces it.
_Avoid_: Side, edge, segment

**Shared Wall**:
The physical wall between two adjacent Rooms on a Floor Plan, 4.5″ thick, separating their facing Walls.
_Avoid_: Partition, dividing wall

**Corner**:
The point where two consecutive Walls of a Room meet, turning left or right by 90° unless an angle is measured; a reflex Corner (as in an L-shaped Room) turns the opposite way to the others.
_Avoid_: Vertex, joint

**Closure**:
How a Room's outline is finished: open while still being measured, closed by a calculated last Wall (only where the walk doesn't already return to the first Corner), or closed with every Wall measured and any Closure Gap spread across them.
_Avoid_: Completion, finish

**Closure Gap**:
The distance between where a Room's last Wall ends and where its first Wall began, caused by small errors in the Measurements.
_Avoid_: Error, drift, mismatch

**Opening**:
A gap through, or a recess in, a Wall, recorded once and shown in every Room it opens into; positioned by its distance from a Wall's starting Corner and sized by its width; either a Door, a Window, an Archway or a Fireplace.
_Avoid_: Aperture, hole

**Door**:
An Opening people walk through.

**Window**:
An Opening for light or air, not walked through.

**Archway**:
An Opening people walk through with no door hung in it; its top may be square or arched.
_Avoid_: Wall opening, passage, doorway, cased opening

**Fireplace**:
An Opening recessed into one side of a Wall for a fire; shown only in the Room it was entered from.
_Avoid_: Hearth, chimney breast

**Stub Wall**:
A short, full-height wall standing square off one of a Room's Walls into the Room, its other end free, partly separating one open space from another; positioned by its near face's distance from the Wall's starting Corner, sized by its length, and 4.5″ thick, like every wall. It belongs to its Room alone and does not change the Room's area.
_Avoid_: Wing wall, pony wall, half wall, knee wall (a pony wall is short in height, not in length)

**Measurement**:
A length the user measured in the house and entered by hand, in decimal inches to the nearest tenth.
_Avoid_: Reading, dimension
