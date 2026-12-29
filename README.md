# Measurement Reference Extension Specification

- **Title:** Measurement Reference
- **Identifier:** <https://stac-extensions.github.io/measurement-reference/v0.1.0/schema.json>
- **Field Name Prefix:** mref
- **Scope:** Item, Asset
- **Extension [Maturity Classification](https://github.com/radiantearth/stac-spec/tree/master/extensions/README.md#extension-maturity):** Proposal
- **Owner**: @fabricebrito

This document explains the Measurement Reference Extension to the [SpatioTemporal Asset Catalog](https://github.com/radiantearth/stac-spec) (STAC) specification.

Measurement Reference describes the locations and areas used to establish a
measurement baseline, calibrate a product, georeference data or independently
validate results. For example, two velocity products covering the same city can
assign zero motion to different areas. This extension records where each
baseline was established and what value was assigned. It makes no assumption
about sensor, software, physical stability or zero motion.

Version 0.1.0 targets STAC 1.1.0. The identifier above is proposed for
publication. Use the local Draft-07 schema during review.

- Examples:
  - [Item example](examples/snapping-psi.json) with a local reference area
  - [Footprint example](examples/snapping-psi-footprint.json) covering the entire product
  - [Asset example](examples/asset-reference.json) with a negative reference velocity
  - [Item and Asset example](examples/combined-validation.json) with independent checkpoints
  - [Cross-domain examples](#cross-domain-examples) from GNSS, photogrammetry and other applications
- [JSON Schema](json-schema/schema.json)
- [Changelog](./CHANGELOG.md)

## Fields

The field in the table below can be used in these parts of STAC documents:

- [ ] Catalogs
- [ ] Collections (including Summaries and Item Asset Definitions)
- [x] Item Properties
- [x] Assets in Items
- [ ] Links
- [ ] Bands

| Field Name      | Type                                    | Description |
| --------------- | --------------------------------------- | ----------- |
| mref:references | \[[Reference Object](#reference-object)] | **REQUIRED** in Item Properties or at least one Asset. The array MUST contain at least one reference. |

### Additional Field Information

#### mref:references

The key words MUST, MUST NOT, SHOULD and MAY have the meanings defined in
[BCP 14](https://www.rfc-editor.org/rfc/rfc8174) when capitalized.

An [Item](https://github.com/radiantearth/stac-spec/blob/v1.1.0/item-spec/item-spec.md)
using this extension MUST include the exact proposed identifier in
`stac_extensions`. It MUST supply the field in `properties`, directly in one or
more objects under `assets`, or both. Every occurrence MUST be valid.
The Item root, Catalogs, Collections and individual bands are outside this scope.
This version reserves the `mref:` namespace for the field above. Other namespaces
and custom metadata MAY coexist.

Following [STAC Asset inheritance](https://github.com/radiantearth/stac-spec/blob/v1.1.0/commons/assets.md),
Item references describe the product and serve as defaults for its Assets.
An Asset's own array replaces the entire default array for that Asset.
Consumers MUST NOT concatenate the arrays. To retain a shared reference alongside
an Asset-specific one, repeat it in the Asset array. Without an Item default,
an Asset with no field has no declared references.

Each entry describes one use. Array order conveys no priority, weighting or
processing sequence. Use separate entries when roles or values differ, even at
the same location. A MultiPoint or MultiPolygon groups locations sharing all
metadata. Consumers MUST NOT infer an averaging rule from a group.

### Reference Object

Member names inside this object are unprefixed. All strings MUST be non-empty.

| Field Name | Type | Description |
| --- | --- | --- |
| `id` | string | Optional identifier, such as a station code. No global uniqueness is implied. |
| `type` | string | **REQUIRED**. Purpose from the open vocabulary below. |
| `geometry` | GeoJSON Geometry | **REQUIRED** when `scope` is absent. Effective location or area. |
| `scope` | string | **REQUIRED** when `geometry` is absent. Only `footprint` is defined. |
| `radius` | number | Optional positive distance in metres around a Point. |
| `quantity` | string | Physical or mathematical quantity. **REQUIRED** with `value`. |
| `value` | number | Optional scalar assigned to the reference. |
| `unit` | string | Measurement unit. **REQUIRED** with `value`. |
| `description` | string | Optional explanation of selection, assumptions or interpretation. |

#### Reference Types

| Type | Meaning |
| --- | --- |
| `baseline` | Establishes the basis against which relative measurements are expressed. |
| `calibration` | Supplies information to estimate or correct systematic measurement errors. |
| `georeferencing` | Anchors spatial data to known geographic locations. |
| `validation` | Provides an independent check of product quality or accuracy. |

Producers SHOULD reuse these terms when applicable. They MAY define additional
terms so new disciplines can describe distinct purposes without waiting for a
schema release. Producers SHOULD explain new terms in `description`. Consumers
SHOULD preserve unfamiliar terms without assigning them a known meaning.

For interferometry, use [InSAR](https://github.com/stac-extensions/insar) to identify
the reference acquisition and `baseline` here to identify the spatial reference for motion.

A control used to fit a correction MUST NOT be described as independent
validation of that fit. In the [combined example](examples/combined-validation.json),
the overview inherits the calibration point. The data Asset repeats it and
adds two withheld checkpoints.

#### Geometry, Radius and Scope

Exactly one of `geometry` and `scope` MUST be present. Neither changes the
Item's geometry or bounding box. A reference MAY lie outside the footprint,
as in the [external GNSS station](examples/gnss.json).

Explicit geometries MUST follow [RFC 7946 section 3.1](https://www.rfc-editor.org/rfc/rfc7946#section-3.1)
and MUST be Point, MultiPoint, Polygon or MultiPolygon. Positions MUST contain
longitude (−180 to 180) then latitude (−90 to 90) in WGS 84 decimal degrees.
An optional third number gives height in metres above or below the WGS 84
ellipsoid. This height locates the point independently of any assigned scalar.
Reference coordinates remain geographic even when
[Projection](https://github.com/stac-extensions/projection) specifies a projected CRS for the Asset.

Coordinate arrays MUST be non-empty. Polygon rings MUST have at least four
positions and close with the starting position. A Point with `radius` defines
the centre of a circular reference area. The radius MUST be finite and strictly
positive. It MUST NOT accompany any other geometry or footprint scope.
Use a Polygon for a known irregular boundary.

With `"scope": "footprint"`, the entire spatial support of the product is used.
At Item level this means the Item geometry, including holes. An inherited Item
reference retains that extent. An explicit Asset-level footprint uses the
Asset's independently defined coverage when available, otherwise the Item
geometry. Producers MUST supply explicit reference geometry if the intended
extent differs or the applicable footprint is unknown. A bounding box alone
does not establish coverage.

#### Quantities and Units

A `value` MUST have both `quantity` and `unit`. It can be negative, zero or
positive. It records an assignment. A measured sample, estimated bias or applied
correction does not by itself establish that assignment. Omit `value` when no
scalar was assigned. A quantity MAY still identify what was calibrated.

An assigned value does not change the pixel scale or offset defined by
[Raster](https://github.com/stac-extensions/raster).

The quantity vocabulary is open. Producers SHOULD use descriptive lower-case
names with underscores, such as `los_velocity`, `vertical_displacement`,
`horizontal_displacement`, `elevation_change`, `ellipsoidal_height`,
`gage_height` or `magnetic_flux_density`. Explain ambiguous signs, axes or local
datums in the description or associated documentation.

Following [STAC common metadata](https://github.com/radiantearth/stac-spec/blob/v1.1.0/commons/common-metadata.md#units),
units SHOULD use [UCUM](https://ucum.org/) codes or
[UDUNITS-2](https://docs.unidata.ucar.edu/udunits/current/) symbols or singular
names. Examples use `m`, `nT` and the UDUNITS-style `mm/year`. No separate unit
registry is defined.

## Best Practices

Use linked datasets for complete ground control inventories, calibration models,
uncertainties, vectors and time series. This version does not encode those data.
Use [Processing](https://github.com/stac-extensions/processing) for lineage and
[Scientific](https://github.com/stac-extensions/scientific) for citations.

### Cross-Domain Examples

All coordinates, values, identifiers and dates in the examples are synthetic.
Asset links are illustrative placeholders.

| Item | What the reference describes |
| --- | --- |
| [GNSS](examples/gnss.json) | A surveyed 3D base station without an assigned scalar |
| [Optical image correlation](examples/optical-correlation.json) | Bedrock used to estimate displacement offsets |
| [LiDAR](examples/lidar.json) | A surveyed height of 84.32 m used in calibration |
| [Photogrammetry](examples/photogrammetry.json) | Three separately identified ground controls |
| [DEM differencing](examples/dem-differencing.json) | Terrain assigned zero elevation change for bias correction |
| [Hydrology](examples/hydrology.json) | The local zero of a stream gauge |
| [Geophysics](examples/geophysics.json) | A magnetic base station assigned 46,500 nT |
| [Asset only](examples/asset-reference.json) | A moving baseline assigned −2.5 mm/year |
| [Item and Asset](examples/combined-validation.json) | Shared calibration and independent MultiPoint validation |

## Contributing

All contributions are subject to the
[STAC Specification Code of Conduct](https://github.com/radiantearth/stac-spec/blob/master/CODE_OF_CONDUCT.md).
Please follow the [STAC specification contributing guide](https://github.com/radiantearth/stac-spec/blob/master/CONTRIBUTING.md).

### Running tests

Schema validation checks structure, dimensions and ranges. It cannot establish
coordinate order where ranges overlap, ring closure, topology, scientific
stability, independence, unit compatibility or agreement with processing inputs.

Use Node.js 22 and run the same checks as CI.

```sh
npm ci --ignore-scripts
npm test
```

Run `npm run lint` for formatting and Markdown checks or
`node test/validation.js` for schema and example tests alone. Ajv registers the
local extension by its proposed identifier and checks each example separately
against STAC core and the extension. Other extensions require their own checks.

The offline fixtures in `test/schemas` are copies of
[STAC Item 1.1.0](https://schemas.stacspec.org/v1.1.0/item-spec/json-schema/item.json)
and its sibling dependencies ([license](test/LICENSE-STAC)), plus GeoJSON
[Feature](https://geojson.org/schema/Feature.json) and
[Geometry](https://geojson.org/schema/Geometry.json). The extension uses local
coordinate definitions to constrain dimensions, ranges and geometry types.
