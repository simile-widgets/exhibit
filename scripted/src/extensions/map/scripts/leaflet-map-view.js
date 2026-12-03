/**
 * @fileOverview Leaflet map view for SIMILE Exhibit (keyless OSM default,
 *    no Google Maps API key required).
 */

/**
 * @class
 * @constructor
 * @param {Element} containerElmt
 * @param {Exhibit.UIContext} uiContext
 */
Exhibit.LeafletMapView = function(containerElmt, uiContext) {
    Exhibit.LeafletMapView._initialize();

    var view = this;
    Exhibit.jQuery.extend(this, new Exhibit.View(
        "map-leaflet",
        containerElmt,
        uiContext
    ));
    this.addSettingSpecs(Exhibit.LeafletMapView._settingSpecs);

    this._overlays = [];
    this._accessors = {
        "getProxy":    function(itemID, database, visitor) {
            visitor(itemID);
        },
        "getColorKey": null,
        "getSizeKey":  null,
        "getIconKey":  null,
        "getIcon":     null
    };
    this._colorCoder = null;
    this._sizeCoder = null;
    this._iconCoder = null;

    this._selectListener = null;
    this._itemIDToMarker = {};
    this._markerLabelExpression = null;
    this._markerCache = {};

    this._shown = false;

    this._onItemsChanged = function() {
        view._reconstruct();
    };
    Exhibit.jQuery(uiContext.getCollection().getElement()).bind(
        "onItemsChanged.exhibit",
        view._onItemsChanged
    );

    this.register();
};

/**
 * @constant
 */
Exhibit.LeafletMapView._settingSpecs = {
    "latlngOrder":         { "type": "enum",     "defaultValue": "latlng", "choices": [ "latlng", "lnglat" ] },
    "latlngPairSeparator": { "type": "text",     "defaultValue": ";" },
    "center":              { "type": "float",    "defaultValue": [0.0, 0.0], "dimensions": 2 },
    "zoom":                { "type": "float",    "defaultValue": 2 },
    "maxAutoZoom":         { "type": "int",      "defaultValue": 18 },
    "autoposition":        { "type": "boolean",  "defaultValue": false },
    "scrollWheelZoom":     { "type": "boolean",  "defaultValue": true },
    "scaleControl":        { "type": "boolean",  "defaultValue": true },
    "mapHeight":           { "type": "int",      "defaultValue": 400 },
    "mapConstructor":      { "type": "function", "defaultValue": null },
    "tileUrl":             { "type": "text",     "defaultValue": "https://tile.openstreetmap.org/{z}/{x}/{y}.png" },
    "tileAttribution":     { "type": "text",     "defaultValue": "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors" },
    "tileMaxZoom":         { "type": "int",      "defaultValue": 19 },
    "tileSubdomains":      { "type": "text",     "defaultValue": "abc" },
    "overlayUrl":          { "type": "text",     "defaultValue": null },
    "overlayBounds":       { "type": "float",    "defaultValue": null, "dimensions": 4 },
    "overlayOpacity":      { "type": "float",    "defaultValue": 0.85 },
    "markerLabel":         { "type": "text",     "defaultValue": ".label" },
    "color":               { "type": "text",     "defaultValue": "#FF9000" },
    "colorCoder":          { "type": "text",     "defaultValue": null },
    "sizeCoder":           { "type": "text",     "defaultValue": null },
    "iconCoder":           { "type": "text",     "defaultValue": null },
    "selectCoordinator":   { "type": "text",     "defaultValue": null },

    "iconSize":            { "type": "int",      "defaultValue": 0 },
    "iconFit":             { "type": "text",     "defaultValue": "smaller" },
    "iconScale":           { "type": "float",    "defaultValue": 1 },
    "iconOffsetX":         { "type": "float",    "defaultValue": 0 },
    "iconOffsetY":         { "type": "float",    "defaultValue": 0 },
    "shape":               { "type": "text",     "defaultValue": "circle" },
    "shapeWidth":          { "type": "int",      "defaultValue": 24 },
    "shapeHeight":         { "type": "int",      "defaultValue": 24 },
    "shapeAlpha":          { "type": "float",    "defaultValue": 0.7 },
    "pin":                 { "type": "boolean",  "defaultValue": true },
    "pinHeight":           { "type": "int",      "defaultValue": 6 },
    "pinWidth":            { "type": "int",      "defaultValue": 6 },
    "borderOpacity":       { "type": "float",    "defaultValue": 0.5 },
    "borderWidth":         { "type": "int",      "defaultValue": 1 },
    "borderColor":         { "type": "text",     "defaultValue": null },
    "opacity":             { "type": "float",    "defaultValue": 0.7 },
    "sizeLegendLabel":     { "type": "text",     "defaultValue": null },
    "colorLegendLabel":    { "type": "text",     "defaultValue": null },
    "iconLegendLabel":     { "type": "text",     "defaultValue": null },
    "markerScale":         { "type": "text",     "defaultValue": null },
    "markerFontFamily":    { "type": "text",     "defaultValue": "12pt sans-serif" },
    "markerFontColor":     { "type": "text",     "defaultValue": "black" },
    "showHeader":          { "type": "boolean",  "defaultValue": true },
    "showSummary":         { "type": "boolean",  "defaultValue": true },
    "showFooter":          { "type": "boolean",  "defaultValue": true }
};

/**
 * @constant
 */
Exhibit.LeafletMapView._accessorSpecs = [
    {   "accessorName":   "getProxy",
        "attributeName":  "proxy"
    },
    {   "accessorName": "getLatlng",
        "alternatives": [
            {   "bindings": [
                    {   "attributeName":  "latlng",
                        "types":          [ "float", "float" ],
                        "bindingNames":   [ "lat", "lng" ]
                    }
                ]
            },
            {   "bindings": [
                    {   "attributeName":  "lat",
                        "type":           "float",
                        "bindingName":    "lat"
                    },
                    {   "attributeName":  "lng",
                        "type":           "float",
                        "bindingName":    "lng"
                    }
                ]
            }
        ]
    },
    {   "accessorName":   "getPolygon",
        "attributeName":  "polygon",
        "type":           "text"
    },
    {   "accessorName":   "getPolyline",
        "attributeName":  "polyline",
        "type":           "text"
    },
    {   "accessorName":   "getColorKey",
        "attributeName":  "marker",
        "type":           "text"
    },
    {   "accessorName":   "getColorKey",
        "attributeName":  "colorKey",
        "type":           "text"
    },
    {   "accessorName":   "getSizeKey",
        "attributeName":  "sizeKey",
        "type":           "text"
    },
    {   "accessorName":   "getIconKey",
        "attributeName":  "iconKey",
        "type":           "text"
    },
    {   "accessorName":   "getIcon",
        "attributeName":  "icon",
        "type":           "url"
    }
];

/**
 * @private
 * @static
 */
Exhibit.LeafletMapView._initialize = function() {
    if (!Exhibit.MapExtension.initialized) {
        var rel;
        Exhibit.jQuery("head link").each(function(i, el) {
            rel = Exhibit.jQuery(el).attr("rel");
            if (rel && rel.match(/\b(exhibit-map-painter|exhibit\/map-painter)\b/)) {
                Exhibit.MapExtension.markerUrlPrefix = Exhibit.jQuery(el).attr("href") + "?";
            }
        });

        Exhibit.MapExtension.Marker.detectCanvas();
        Exhibit.MapExtension.initialized = true;
    }
};

/**
 * @param {Object} configuration
 * @param {Element} containerElmt
 * @param {Exhibit.UIContext} uiContext
 * @returns {Exhibit.LeafletMapView}
 */
Exhibit.LeafletMapView.create = function(configuration, containerElmt, uiContext) {
    var view = new Exhibit.LeafletMapView(
        containerElmt,
        Exhibit.UIContext.create(configuration, uiContext)
    );
    Exhibit.LeafletMapView._configure(view, configuration);

    view._internalValidate();
    view._initializeUI();
    return view;
};

/**
 * @param {Element} configElmt
 * @param {Element} containerElmt
 * @param {Exhibit.UIContext} uiContext
 * @returns {Exhibit.LeafletMapView}
 */
Exhibit.LeafletMapView.createFromDOM = function(configElmt, containerElmt, uiContext) {
    var configuration, view;
    configuration = Exhibit.getConfigurationFromDOM(configElmt);
    view = new Exhibit.LeafletMapView(
        containerElmt !== null ? containerElmt : configElmt,
        Exhibit.UIContext.createFromDOM(configElmt, uiContext)
    );

    Exhibit.SettingsUtilities.createAccessorsFromDOM(configElmt, Exhibit.LeafletMapView._accessorSpecs, view._accessors);
    Exhibit.SettingsUtilities.collectSettingsFromDOM(configElmt, view.getSettingSpecs(), view._settings);
    Exhibit.LeafletMapView._configure(view, configuration);

    view._internalValidate();
    view._initializeUI();
    return view;
};

/**
 * @static
 * @param {Exhibit.LeafletMapView} view
 * @param {Object} configuration
 */
Exhibit.LeafletMapView._configure = function(view, configuration) {
    var accessors;
    Exhibit.SettingsUtilities.createAccessors(configuration, Exhibit.LeafletMapView._accessorSpecs, view._accessors);
    Exhibit.SettingsUtilities.collectSettings(configuration, view.getSettingSpecs(), view._settings);

    accessors = view._accessors;
    view._getLatlng = accessors.getLatlng !== null ?
        function(itemID, database, visitor) {
            accessors.getProxy(itemID, database, function(proxy) {
                accessors.getLatlng(proxy, database, visitor);
            });
        } :
        null;

    view._markerLabelExpression = Exhibit.ExpressionParser.parse(view._settings.markerLabel);
};

/**
 *
 */
Exhibit.LeafletMapView.prototype.dispose = function() {
    var view = this;
    Exhibit.jQuery(this.getUIContext().getCollection().getElement()).unbind(
        "onItemsChanged.exhibit",
        view._onItemsChanged
    );

    this._clearOverlays();
    if (this._map !== null && typeof this._map.remove === "function") {
        this._map.remove();
    }
    this._map = null;

    if (this._selectListener !== null) {
        this._selectListener.dispose();
        this._selectListener = null;
    }

    this._itemIDToMarker = null;
    this._markerCache = null;

    this._dom.dispose();
    this._dom = null;

    this._dispose();
};

/**
 * @private
 */
Exhibit.LeafletMapView.prototype._internalValidate = function() {
    var exhibit, selectCoordinator, self;
    exhibit = this.getUIContext().getMain();
    if (typeof this._accessors.getColorKey !== "undefined" && this._accessors.getColorKey !== null) {
        if (typeof this._settings.colorCoder !== "undefined" && this._settings.colorCoder !== null) {
            this._colorCoder = exhibit.getComponent(this._settings.colorCoder);
        }
        if (typeof this._colorCoder === "undefined" || this._colorCoder === null) {
            this._colorCoder = new Exhibit.DefaultColorCoder(this.getUIContext());
        }
    }
    if (typeof this._accessors.getSizeKey !== "undefined" && this._accessors.getSizeKey !== null) {
        if (typeof this._settings.sizeCoder !== "undefined" && this._settings.sizeCoder !== null) {
            this._sizeCoder = exhibit.getComponent(this._settings.sizeCoder);
            if (typeof this._settings.markerScale !== "undefined" && this._settings.markerScale !== null) {
                this._sizeCoder._settings.markerScale = this._settings.markerScale;
            }
        }
    }
    if (typeof this._accessors.getIconKey !== "undefined" && this._accessors.getIconKey !== null) {
        if (typeof this._settings.iconCoder !== "undefined" && this._settings.iconCoder !== null) {
            this._iconCoder = exhibit.getComponent(this._settings.iconCoder);
        }
    }
    if (typeof this._settings.selectCoordinator !== "undefined") {
        selectCoordinator = exhibit.getComponent(this._settings.selectCoordinator);
        if (selectCoordinator !== null) {
            self = this;
            this._selectListener = selectCoordinator.addListener(function(o) {
                self._select(o);
            });
        }
    }
};

/**
 * @private
 */
Exhibit.LeafletMapView.prototype._initializeUI = function() {
    var self, legendWidgetSettings, mapDiv;

    self = this;

    legendWidgetSettings = {};
    legendWidgetSettings.colorGradient = (this._colorCoder !== null && typeof this._colorCoder._gradientPoints !== "undefined");
    legendWidgetSettings.colorMarkerGenerator = this._createColorMarkerGenerator();
    legendWidgetSettings.sizeMarkerGenerator = this._createSizeMarkerGenerator();
    legendWidgetSettings.iconMarkerGenerator = this._createIconMarkerGenerator();

    Exhibit.jQuery(this.getContainer()).empty();
    this._dom = Exhibit.ViewUtilities.constructPlottingViewDom(
        this.getContainer(),
        this.getUIContext(),
        this._settings.showSummary && this._settings.showHeader,
        {
            "onResize": function() {
                if (self._map && typeof self._map.invalidateSize === "function") {
                    self._map.invalidateSize();
                }
            }
        },
        legendWidgetSettings
    );

    mapDiv = this._dom.plotContainer;
    Exhibit.jQuery(mapDiv)
        .addClass("exhibit-mapView-map")
        .css("height", this._settings.mapHeight);

    this._map = this._constructLeafletMap(mapDiv);
    this._reconstruct();
};

/**
 * @private
 * @param {Element} mapDiv
 * @returns {L.Map}
 */
Exhibit.LeafletMapView.prototype._constructLeafletMap = function(mapDiv) {
    var settings, map, tileOptions, bounds;
    settings = this._settings;
    if (typeof settings.mapConstructor !== "undefined" &&
        settings.mapConstructor !== null) {
        return settings.mapConstructor(mapDiv);
    }

    map = L.map(mapDiv, {
        "center": [ settings.center[0], settings.center[1] ],
        "zoom": settings.zoom,
        "scrollWheelZoom": settings.scrollWheelZoom
    });

    tileOptions = {
        "attribution": settings.tileAttribution,
        "maxZoom": settings.tileMaxZoom
    };
    if (settings.tileUrl.indexOf("{s}") !== -1 && settings.tileSubdomains) {
        tileOptions.subdomains = settings.tileSubdomains;
    }
    L.tileLayer(settings.tileUrl, tileOptions).addTo(map);

    if (settings.scaleControl) {
        L.control.scale().addTo(map);
    }

    if (settings.overlayUrl && settings.overlayBounds && settings.overlayBounds.length === 4) {
        bounds = [
            [ settings.overlayBounds[0], settings.overlayBounds[1] ],
            [ settings.overlayBounds[2], settings.overlayBounds[3] ]
        ];
        L.imageOverlay(settings.overlayUrl, bounds, {
            "opacity": settings.overlayOpacity
        }).addTo(map);
    }

    return map;
};

/**
 * @private
 * @returns {Function}
 */
Exhibit.LeafletMapView.prototype._createColorMarkerGenerator = function() {
    var settings = this._settings;

    return function(color) {
        return Exhibit.jQuery.simileBubble(
            "createTranslucentImage",
            Exhibit.MapExtension.Marker.makeIcon(settings.shapeWidth, settings.shapeHeight, color, null, null, settings.iconSize, settings).iconURL,
            "middle"
        );
    };
};

/**
 * @returns {Function}
 */
Exhibit.LeafletMapView.prototype._createSizeMarkerGenerator = function() {
    var settings = Exhibit.jQuery.extend({}, this._settings);
    settings.pinHeight = 0;
    return function(iconSize) {
        return Exhibit.jQuery.simileBubble(
            "createTranslucentImage",
            Exhibit.MapExtension.Marker.makeIcon(settings.shapeWidth, settings.shapeHeight, settings.color, null, null, iconSize, settings).iconURL,
            "middle"
        );
    };
};

/**
 * @private
 * @returns {Function}
 */
Exhibit.LeafletMapView.prototype._createIconMarkerGenerator = function() {
    return function(iconURL) {
        var elmt = Exhibit.jQuery("<img/>")
            .attr("src", iconURL)
            .css("vertical-align", "middle")
            .css("height", 40);
        return Exhibit.jQuery(elmt).get(0);
    };
};

/**
 * @private
 */
Exhibit.LeafletMapView.prototype._clearOverlays = function() {
    var i;
    if (this._map) {
        this._map.closePopup();
        for (i = 0; i < this._overlays.length; i++) {
            this._map.removeLayer(this._overlays[i]);
        }
    }
    this._overlays = [];
};

/**
 * @private
 */
Exhibit.LeafletMapView.prototype._reconstruct = function() {
    var currentSize, unplottableItems;

    this._clearOverlays();

    if (typeof this._dom.legendWidget !== "undefined" && this._dom.legendWidget !== null) {
        this._dom.legendWidget.clear();
    }

    if (typeof this._dom.legendGradientWidget !== "undefined" && this._dom.legendGradientWidget !== null) {
        this._dom.legendGradientWidget.reconstruct();
    }

    this._itemIDToMarker = {};

    currentSize = this.getUIContext().getCollection().countRestrictedItems();
    unplottableItems = [];

    if (currentSize > 0) {
        this._rePlotItems(unplottableItems);
    }

    this._dom.setUnplottableMessage(currentSize, unplottableItems);
};

/**
 * @private
 * @param {Array} unplottableItems
 */
Exhibit.LeafletMapView.prototype._rePlotItems = function(unplottableItems) {
    var self, collection, database, settings, accessors, currentSet, locationToData, hasColorKey, hasSizeKey, hasIconKey, hasIcon, hasPoints, hasPolygons, hasPolylines, makeLatLng, bounds, colorCodingFlags, sizeCodingFlags, iconCodingFlags, addMarkerAtLocation, latlngKey, legendWidget, colorCoder, keys, legendGradientWidget, k, key, color, sizeCoder, points, space, i, size, iconCoder, icon;

    self = this;
    collection = this.getUIContext().getCollection();
    database = this.getUIContext().getDatabase();
    settings = this._settings;
    accessors = this._accessors;

    currentSet = collection.getRestrictedItems();
    locationToData = {};
    hasColorKey = (accessors.getColorKey !== null);
    hasSizeKey = (accessors.getSizeKey !== null);
    hasIconKey = (accessors.getIconKey !== null);
    hasIcon = (accessors.getIcon !== null);

    hasPoints = (this._getLatlng !== null);
    hasPolygons = (accessors.getPolygon !== null);
    hasPolylines = (accessors.getPolyline !== null);

    makeLatLng = (settings.latlngOrder === "latlng") ?
        function(first, second) {
            return L.latLng(first, second);
        } : function(first, second) {
            return L.latLng(second, first);
        };

    colorCodingFlags = {
        "mixed": false,
        "missing": false,
        "others": false,
        "keys": new Exhibit.Set()
    };

    sizeCodingFlags = {
        "mixed": false,
        "missing": false,
        "others": false,
        "keys": new Exhibit.Set()
    };

    iconCodingFlags = {
        "mixed": false,
        "missing": false,
        "others": false,
        "keys": new Exhibit.Set()
    };

    currentSet.visit(function(itemID) {
        var latlngs, polygons, polylines, colorVal, colorKeys, sizeKeys, iconKeys, n, latlng, keyStr, locationData;
        latlngs = [];
        polygons = [];
        polylines = [];

        if (hasPoints) {
            self._getLatlng(itemID, database, function(v) {
                if (v !== null && typeof v.lat !== "undefined" && v.lat !== null && typeof v.lng !== "undefined" && v.lng !== null) {
                    latlngs.push(v);
                }
            });
        }

        if (hasPolygons) {
            accessors.getPolygon(itemID, database, function(v) {
                if (v !== null) {
                    polygons.push(v);
                }
            });
        }

        if (hasPolylines) {
            accessors.getPolyline(itemID, database, function(v) {
                if (v !== null) {
                    polylines.push(v);
                }
            });
        }

        if (latlngs.length > 0 || polygons.length > 0 || polylines.length > 0) {
            colorVal = self._settings.color;
            colorKeys = null;
            if (hasColorKey) {
                colorKeys = new Exhibit.Set();
                accessors.getColorKey(itemID, database, function(v) {
                    colorKeys.add(v);
                });

                colorVal = self._colorCoder.translateSet(colorKeys, colorCodingFlags);
            }

            if (latlngs.length > 0) {
                sizeKeys = null;
                if (hasSizeKey) {
                    sizeKeys = new Exhibit.Set();
                    accessors.getSizeKey(itemID, database, function(v) {
                        sizeKeys.add(v);
                    });
                }

                iconKeys = null;
                if (hasIconKey) {
                    iconKeys = new Exhibit.Set();
                    accessors.getIconKey(itemID, database, function(v) {
                        iconKeys.add(v);
                    });
                }

                for (n = 0; n < latlngs.length; n++) {
                    latlng = latlngs[n];
                    keyStr = latlng.lat + "," + latlng.lng;
                    if (typeof locationToData[keyStr] !== "undefined") {
                        locationData = locationToData[keyStr];
                        locationData.items.push(itemID);
                        if (hasColorKey) {
                            locationData.colorKeys.addSet(colorKeys);
                        }
                        if (hasSizeKey) {
                            locationData.sizeKeys.addSet(sizeKeys);
                        }
                        if (hasIconKey) {
                            locationData.iconKeys.addSet(iconKeys);
                        }
                    } else {
                        locationData = {
                            "latlng": latlng,
                            "items":  [ itemID ]
                        };
                        if (hasColorKey) {
                            locationData.colorKeys = colorKeys;
                        }
                        if (hasSizeKey) {
                            locationData.sizeKeys = sizeKeys;
                        }
                        if (hasIconKey) {
                            locationData.iconKeys = iconKeys;
                        }
                        locationToData[keyStr] = locationData;
                    }
                }
            }

            for (n = 0; n < polygons.length; n++) {
                self._plotPolygon(itemID, polygons[n], colorVal, makeLatLng);
            }
            for (n = 0; n < polylines.length; n++) {
                self._plotPolyline(itemID, polylines[n], colorVal, makeLatLng);
            }
        } else {
            unplottableItems.push(itemID);
        }
    });

    addMarkerAtLocation = function(locationData) {
        var itemCount, shape, colorVal, iconSize, iconVal, point, marker, x;

        itemCount = locationData.items.length;
        if (typeof bounds === "undefined" || bounds === null) {
            bounds = L.latLngBounds([]);
        }

        shape = self._settings.shape;

        colorVal = self._settings.color;
        if (hasColorKey) {
            colorVal = self._colorCoder.translateSet(locationData.colorKeys, colorCodingFlags);
        }
        iconSize = self._settings.iconSize;
        if (hasSizeKey) {
            iconSize = self._sizeCoder.translateSet(locationData.sizeKeys, sizeCodingFlags);
        }

        iconVal = null;
        if (itemCount === 1) {
            if (hasIcon) {
                accessors.getIcon(locationData.items[0], database, function(v) {
                    iconVal = v;
                });
            }
        }
        if (hasIconKey) {
            iconVal = self._iconCoder.translateSet(locationData.iconKeys, iconCodingFlags);
        }

        point = makeLatLng(locationData.latlng.lat, locationData.latlng.lng);
        bounds.extend(point);

        marker = self._makeMarker(
            point,
            shape,
            colorVal,
            iconSize,
            iconVal,
            itemCount === 1 ? "" : itemCount.toString(),
            self._settings
        );

        marker.on("click", function() {
            self._showInfoWindow(locationData.items, null, marker);
            if (self._selectListener !== null) {
                self._selectListener.fire({ "itemIDs": locationData.items });
            }
        });

        marker.addTo(self._map);
        self._overlays.push(marker);

        for (x = 0; x < locationData.items.length; x++) {
            self._itemIDToMarker[locationData.items[x]] = marker;
        }
    };

    try {
        for (latlngKey in locationToData) {
            if (locationToData.hasOwnProperty(latlngKey)) {
                addMarkerAtLocation(locationToData[latlngKey]);
            }
        }
    } catch (e) {
        Exhibit.Debug.exception(e);
    }

    if (hasColorKey) {
        legendWidget = this._dom.legendWidget;
        colorCoder = this._colorCoder;
        keys = colorCodingFlags.keys.toArray().sort();

        if (typeof colorCoder._gradientPoints !== "undefined" && colorCoder._gradientPoints !== null) {
            legendGradientWidget = this._dom.legendGradientWidget;
            legendGradientWidget.addGradient(this._colorCoder._gradientPoints);
            if (typeof settings.colorLegendLabel !== "undefined" && settings.colorLegendLabel !== null) {
                legendGradientWidget.addLegendLabel(settings.colorLegendLabel);
            }
        } else {
            for (k = 0; k < keys.length; k++) {
                key = keys[k];
                color = colorCoder.translate(key);
                legendWidget.addEntry(color, key);
            }
            if (typeof settings.colorLegendLabel !== "undefined" && settings.colorLegendLabel !== null) {
                legendWidget.addLegendLabel(settings.colorLegendLabel, "color");
            }
        }

        if (colorCodingFlags.others) {
            legendWidget.addEntry(colorCoder.getOthersColor(), colorCoder.getOthersLabel());
        }

        if (colorCodingFlags.mixed && legendWidget) {
            legendWidget.addEntry(colorCoder.getMixedColor(), colorCoder.getMixedLabel());
        }

        if (colorCodingFlags.missing) {
            legendWidget.addEntry(colorCoder.getMissingColor(), colorCoder.getMissingLabel());
        }
    }

    if (hasSizeKey) {
        legendWidget = this._dom.legendWidget;
        sizeCoder = this._sizeCoder;
        keys = sizeCodingFlags.keys.toArray().sort();
        if (typeof settings.sizeLegendLabel !== "undefined" && settings.sizeLegendLabel !== null) {
            legendWidget.addLegendLabel(settings.sizeLegendLabel, "size");
        }
        if (typeof sizeCoder._gradientPoints !== "undefined" && sizeCoder._gradientPoints !== null) {
            points = sizeCoder._gradientPoints;
            space = (points[points.length - 1].value - points[0].value) / 5;
            keys = [];
            for (i = 0; i < 6; i++) {
                keys.push(Math.floor(points[0].value + space * i));
            }
            for (k = 0; k < keys.length; k++) {
                key = keys[k];
                size = sizeCoder.translate(key);
                legendWidget.addEntry(size, key, "size");
            }
        } else {
            for (k = 0; k < keys.length; k++) {
                key = keys[k];
                size = sizeCoder.translate(key);
                legendWidget.addEntry(size, key, "size");
            }
            if (sizeCodingFlags.others) {
                legendWidget.addEntry(sizeCoder.getOthersSize(), sizeCoder.getOthersLabel(), "size");
            }
            if (sizeCodingFlags.mixed) {
                legendWidget.addEntry(sizeCoder.getMixedSize(), sizeCoder.getMixedLabel(), "size");
            }
            if (sizeCodingFlags.missing) {
                legendWidget.addEntry(sizeCoder.getMissingSize(), sizeCoder.getMissingLabel(), "size");
            }
        }
    }

    if (hasIconKey) {
        legendWidget = this._dom.legendWidget;
        iconCoder = this._iconCoder;
        keys = iconCodingFlags.keys.toArray().sort();
        if (typeof settings.iconLegendLabel !== "undefined" && settings.iconLegendLabel !== null) {
            legendWidget.addLegendLabel(settings.iconLegendLabel, "icon");
        }
        for (k = 0; k < keys.length; k++) {
            key = keys[k];
            icon = iconCoder.translate(key);
            legendWidget.addEntry(icon, key, "icon");
        }
        if (iconCodingFlags.others) {
            legendWidget.addEntry(iconCoder.getOthersIcon(), iconCoder.getOthersLabel(), "icon");
        }
        if (iconCodingFlags.mixed) {
            legendWidget.addEntry(iconCoder.getMixedIcon(), iconCoder.getMixedLabel(), "icon");
        }
        if (iconCodingFlags.missing) {
            legendWidget.addEntry(iconCoder.getMissingIcon(), iconCoder.getMissingLabel(), "icon");
        }
    }

    if (typeof bounds !== "undefined" && bounds !== null && bounds.isValid() && settings.autoposition && !this._shown) {
        this._map.fitBounds(bounds, {
            "maxZoom": settings.maxAutoZoom
        });
    }

    this._shown = true;
};

/**
 * @private
 * @param {String} itemID
 * @param {String} polygonString
 * @param {String} color
 * @param {Function} makeLatLng
 * @returns {L.Polygon}
 */
Exhibit.LeafletMapView.prototype._plotPolygon = function(itemID, polygonString, color, makeLatLng) {
    var coords, settings, borderColor, polygon;

    coords = this._parsePolygonOrPolyline(polygonString, makeLatLng);
    if (coords.length > 1) {
        settings = this._settings;
        borderColor = (typeof settings.borderColor !== "undefined" && settings.borderColor !== null) ? settings.borderColor : color;

        polygon = L.polygon(coords, {
            "color": borderColor,
            "weight": settings.borderWidth,
            "opacity": settings.borderOpacity,
            "fillColor": color,
            "fillOpacity": settings.opacity
        });

        return this._addPolygonOrPolyline(itemID, polygon);
    }

    return null;
};

/**
 * @private
 * @param {String} itemID
 * @param {String} polylineString
 * @param {String} color
 * @param {Function} makeLatLng
 * @returns {L.Polyline}
 */
Exhibit.LeafletMapView.prototype._plotPolyline = function(itemID, polylineString, color, makeLatLng) {
    var coords, settings, borderColor, polyline;

    coords = this._parsePolygonOrPolyline(polylineString, makeLatLng);
    if (coords.length > 1) {
        settings = this._settings;
        borderColor = (typeof settings.borderColor !== "undefined" && settings.borderColor !== null) ? settings.borderColor : color;

        polyline = L.polyline(coords, {
            "color": borderColor,
            "weight": settings.borderWidth,
            "opacity": settings.borderOpacity
        });

        return this._addPolygonOrPolyline(itemID, polyline);
    }

    return null;
};

/**
 * @private
 * @param {String} itemID
 * @param {L.Polygon|L.Polyline} poly
 * @returns {L.Polygon|L.Polyline}
 */
Exhibit.LeafletMapView.prototype._addPolygonOrPolyline = function(itemID, poly) {
    var self = this;

    poly.addTo(this._map);
    this._overlays.push(poly);

    poly.on("click", function(evt) {
        self._showInfoWindow([itemID], evt.latlng, null);
        if (self._selectListener !== null) {
            self._selectListener.fire({ "itemIDs": [itemID] });
        }
    });

    this._itemIDToMarker[itemID] = poly;

    return poly;
};

/**
 * @private
 * @param {String} s
 * @param {Function} makeLatLng
 * @returns {Array}
 */
Exhibit.LeafletMapView.prototype._parsePolygonOrPolyline = function(s, makeLatLng) {
    var coords, a, i, pair;
    coords = [];

    a = s.split(this._settings.latlngPairSeparator);
    for (i = 0; i < a.length; i++) {
        pair = a[i].split(",");
        coords.push(makeLatLng(parseFloat(pair[0]), parseFloat(pair[1])));
    }

    return coords;
};

/**
 * @private
 * @param {Object} selection
 */
Exhibit.LeafletMapView.prototype._select = function(selection) {
    var itemID, marker;
    itemID = selection.itemIDs[0];
    marker = this._itemIDToMarker[itemID];
    if (typeof marker !== "undefined" && marker !== null) {
        this._showInfoWindow([itemID], null, marker);
    }
};

/**
 * @private
 * @param {Array} items
 * @param {L.LatLng} pos
 * @param {L.Marker} marker
 */
Exhibit.LeafletMapView.prototype._showInfoWindow = function(items, pos, marker) {
    var content, latlng;

    content = this._createInfoWindow(items);
    if (marker && typeof marker.bindPopup === "function") {
        marker.bindPopup(content).openPopup();
    } else if (pos) {
        L.popup()
            .setLatLng(pos)
            .setContent(content)
            .openOn(this._map);
    } else if (marker && typeof marker.getBounds === "function") {
        latlng = marker.getBounds().getCenter();
        L.popup()
            .setLatLng(latlng)
            .setContent(content)
            .openOn(this._map);
    }
};

/**
 * @private
 * @param {Array} items
 * @returns {Element}
 */
Exhibit.LeafletMapView.prototype._createInfoWindow = function(items) {
    return Exhibit.ViewUtilities.fillBubbleWithItems(
        null,
        items,
        this._markerLabelExpression,
        this.getUIContext()
    );
};

/**
 * @static
 * @param {Exhibit.MapExtension.Marker} marker
 * @param {L.LatLng} position
 * @returns {L.Marker}
 */
Exhibit.LeafletMapView.markerToMap = function(marker, position) {
    var icon, shadow, iconOptions;
    icon = marker.getIcon();
    shadow = marker.getShadow();
    iconOptions = {
        "iconUrl": icon.url,
        "iconSize": [ icon.size[0], icon.size[1] ],
        "iconAnchor": [ icon.anchor[0], icon.anchor[1] ],
        "popupAnchor": [ 0, -icon.anchor[1] ]
    };
    if (shadow && shadow.url) {
        iconOptions.shadowUrl = shadow.url;
        iconOptions.shadowSize = [ shadow.size[0], shadow.size[1] ];
        iconOptions.shadowAnchor = [ shadow.anchor[0], shadow.anchor[1] ];
    }
    return L.marker(position, {
        "icon": L.icon(iconOptions)
    });
};

/**
 * Update a cached marker's display icon.
 * @param {String} key
 * @param {String} iconURL
 */
Exhibit.LeafletMapView.prototype.updateMarkerIcon = function(key, iconURL) {
    var cached, currentOptions;
    if (!this._markerCache) {
        return;
    }
    cached = this._markerCache[key];
    if (typeof cached !== "undefined" && cached !== null && cached.options && cached.options.icon) {
        currentOptions = Exhibit.jQuery.extend({}, cached.options.icon.options, {
            "iconUrl": iconURL
        });
        cached.setIcon(L.icon(currentOptions));
    }
};

/**
 * @private
 * @param {L.LatLng} position
 * @param {String} shape
 * @param {String} color
 * @param {Numeric} iconSize
 * @param {String} iconURL
 * @param {String} label
 * @param {Object} settings
 * @returns {L.Marker}
 */
Exhibit.LeafletMapView.prototype._makeMarker = function(position, shape, color, iconSize, iconURL, label, settings) {
    var key, marker, lmarker;

    key = Exhibit.MapExtension.Marker._makeMarkerKey(shape, color, iconSize, iconURL, label);
    marker = Exhibit.MapExtension.Marker.makeMarker(shape, color, iconSize, iconURL, label, settings, this);
    lmarker = Exhibit.LeafletMapView.markerToMap(marker, position);
    this._markerCache[key] = lmarker;
    return lmarker;
};

