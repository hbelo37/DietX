# Local food regions

Made with [Natural Earth](https://www.naturalearthdata.com/), public-domain 1:50m administrative map units ([terms](https://www.naturalearthdata.com/about/terms-of-use/)).

Source: `ne_50m_admin_0_map_units.geojson` from [Natural Earth Vector](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_admin_0_map_units.geojson). The 265 geographic units use the source's GU_A3 identifier and GEOUNIT label. Coordinates were rounded to 0.001 degrees and polygons simplified using Douglas–Peucker (adaptive maximum tolerance 0.025 degrees, preserving small polygons and holes). The geometry is split into eight JSON files for asset management; `areas.js` is lazy-loaded only when someone requests device location.

These regions are an approximate food-planning hint, not a political position, precise address, nationality, current ingredient availability, or official country determination. Small islands, uncertain borders and locations in open water may need manual selection. No geocoder, third-party location API or API key is required; GPS coordinates are processed in the browser and never saved or passed to the AI. Only the selected food region is kept with preferences/plans. Users can always override the suggestion.
