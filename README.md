# Parcel

[Open the Silom study](https://thatmoment51.github.io/parcel-bangkok/)

A browser-based massing study for the พ.5-6 commercial zone in Bangkok. Choose a use, set the public right-of-way width in metres and select the edge adjoining that road. Open Site plan to draw a new parcel or drag corners. The orange segment marks frontage. Switch between Terraced and Slender to inspect each floor schedule, or view the spatial envelope separately. Export study downloads JSON including the plot in longitude/latitude and floor outlines in local metres.

## Local development

Use Node 24. Run `npm ci`, `npm test` and `npm run dev`. Run `npm run build` for a static site in dist. No runtime API keys or external tile services are needed. WebGL 2 is required for the model.

## Data

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provide building ways, height and level tags and road centre lines under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The adapted database site.json is distributed under ODbL 1.0. To rebuild it, save the [OSM map extract](https://api.openstreetmap.org/api/0.6/map?bbox=100.526,13.724,100.534,13.732) as .private/map.osm and run python site.py. The packed rows contain feature type, English name, height in metres (zero if absent) and projected points. Projection uses local metre scales at 13.728 N, 100.530 E. Missing building heights are illustrative. Road strokes are schematic. Input widths refer to the assumed legal right of way.

## Scope

The sample parcel is hypothetical. Confirm the zone and road access independently. The in-app Rulebook links the Silom appraisal, Bangkok ordinance and building regulations used for screening. The envelope shows possible positions at floor intervals. Filling every level can exceed FAR or open space budgets. The design generator selects nested plates and checks aggregate budgets separately. The checks exclude permits, parking, structural and egress design, road network continuity, actual fire vehicle turning paths, environmental assessment and parcel-specific overlays. This study cannot certify compliance.

## Street and roof scenarios

- Compare a baseline and a three-metre pedestrian reserve. The reserve shifts the front of the proposed plates beyond the underlying clearance. The rule envelope stays separate. Check the entire route, kerb cuts and emergency vehicle paths on the ground.
- Show shade traces rays from equally spaced points one metre outside the frontage through nested vertical floor volumes. Solar direction uses Bangkok local time and an approximate non-leap-year declination and equation of time. This isolates the proposed mass. Existing buildings, trees, clouds and façade openings are excluded. The coloured band represents sampled points, not a surveyed footpath.
- Roof rain in cubic metres is horizontal catchment in square metres times rain depth in millimetres divided by 1,000. Nested terraces make this catchment equal to the footprint. The model assumes an empty tank with no losses or discharge during the event. It cannot determine flood depth or pipe sizing.
- The solar preview fits whole 2 × 1.1 m modules in a partial grid within the largest two-metre roof inset. It assumes 425 W per module and a 500 module display limit. Capacity is nominal DC power. Equipment, loading and insolation need independent review.

## Verification

Run `node smoke.mjs` after building with Chrome installed and CHROME_PATH set to its executable if needed. Screenshots go to the ignored .private folder. Unit tests cover open space, offsets, frontage, road and office thresholds, shadows, roof collection and module placement. The stress suite exercises 72 rotated plots. Office operating area is screened using GFA and no 500 m transit exception unless the user confirms it.

## Design review and resident needs

Design review renders the two alternatives at the same scale and compares the chosen priority in physical units. The roof search tests three pool sizes, four orientations and a finite grid of centres. A failed search does not prove that no other layout exists. The illustrated water mass assumes 1.2 m depth. Solar modules overlapping the deck buffer are removed.

Space plan allocates floor area for circulation, services and shared uses. The level 2 parking estimate uses 32 m² per car. These are editable concept choices or fixed budgeting assumptions, not verified room layouts, an egress plan or compliance with parking requirements. Resident needs links two Bangkok studies and illustrates a possible street buffer. The 32% depth band is illustrative.

The weather view measures projected geometric area from a selected azimuth. It does not calculate wind pressure, structural strength, earthquake resistance or foundation capacity. Height targets modify concepts without changing the regulatory envelope. Review all loads with the local design team before relying on any proposal.

## Inside

Choose Inside to inspect a stacked cutaway, then Floor plan to open a numbered home or work bay. Floor outlines come from the massing calculation. The generator tests a shared 14 × 5 m core on nested floor plates, aligns a circulation spine with its centre, then clips modular bays at the perimeter. An upper floor that cannot share the core is flagged and contributes no units. The floor plan rotates to the longest edge for readability. Unassigned area is left visible. Ground-floor and parking diagrams illustrate zoning only.

Inside compares both schemes using a user-selected module width. The 90% net factor applies only to counted bays. Residents and parking demand are scenario assumptions. Floor yield is intentionally separate from the preliminary gross-area budget. These diagrams do not verify accessibility, travel distances, stair separation, fire exits, light, ventilation or legal saleable area. Use Export study while Inside is open to include the selected concept's interior geometry. Local floor drawing coordinates are rotated, while cell points use the same site coordinates as the floor plates.

## Reference comparison

Design review includes a generated reference R. It repeats the Terraced option’s starting footprint at a constant floor height until a further complete storey would exceed the applicable budget, road plane or user height target. It uses the same site, use and roof settings. It is not a competitor project or a measured market average. Changing the priority can favour the reference. Terrace potential is the difference between first and last plate areas on nested plates, without deducting access or plant.

## Reading the envelope

In Envelope, use Rule effect to compare the plot, public street line, perimeter, height plane and aggregate budgets at a selected floor. Early stages intentionally omit constraints. The final stress test fills the full spatial slices. Orange identifies a footprint or cumulative area breach in that hypothetical stack, independent of A and B. The [Bang Rak district map](https://webportal.bangkok.go.th/public/user_files_editor/354/DISTRICT_CPD/2556/1004.pdf) is a reference for the assumed zone. The editor does not perform a legal parcel lookup.
