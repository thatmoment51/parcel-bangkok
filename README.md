# Parcel

[Open the Silom study](https://thatmoment51.github.io/parcel-bangkok/)

A browser-based massing study for the พ.5-6 commercial zone in Bangkok. Choose a use, set the public right-of-way width in metres and select the edge adjoining that road. Open Site plan to draw a new parcel or drag corners. The orange segment marks frontage. Switch between Terraced and Slender to inspect each floor schedule, or view the spatial envelope separately. Export study downloads JSON including the plot in longitude/latitude and floor outlines in local metres.

## Local development

Use Node 24. Run `npm ci`, `npm test` and `npm run dev`. Run `npm run build` for a static site in dist. No runtime API keys or external tile services are needed. WebGL 2 is required for the model.

## Data

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provide building ways, height and level tags and road centre lines under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The adapted database site.json is distributed under ODbL 1.0. To rebuild it, save the [OSM map extract](https://api.openstreetmap.org/api/0.6/map?bbox=100.526,13.724,100.534,13.732) as .private/map.osm and run python site.py. The packed rows contain feature type, English name, height in metres (zero if absent) and projected points. Projection uses local metre scales at 13.728 N, 100.530 E. Missing building heights are illustrative. Road strokes are schematic. Input widths refer to the assumed legal right of way.

## Scope

The sample parcel is hypothetical. Confirm the zone and road access independently. The in-app Rulebook links the Silom appraisal, Bangkok ordinance and building regulations used for screening. The envelope shows possible positions at floor intervals. Filling every level can exceed FAR or open space budgets. The design generator selects nested plates and checks aggregate budgets separately. The checks exclude permits, parking, structural and egress design, road network continuity, actual fire vehicle turning paths, environmental assessment and parcel-specific overlays. This study cannot certify compliance.
