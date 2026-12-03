/**
 * @fileOverview An extension to Exhibit adding a map view with options for
 *    different mapping services.
 * @author David Huynh
 * @author <a href="mailto:karger@mit.edu">David Karger</a>
 * @author <a href="mailto:ryanlee@zepheira.com">Ryan Lee</a>
 * @example Load this file like so:
 * <script src="http://host/exhibit/3.0.0/exhibit-api.js"></script>
 * <script src="http://host/exhibit/3.0.0/extensions/map-extension.js"></script>
 * where "host" is wherever the Exhibit files are based on the web.  Valid
 * parameters are:
 *  bundle [true|false]: load extension files one by one or bundled in one file,
 *       defaults to true
 *  service [google|google2|leaflet]: which mapping service to draw upon,
 *       defaults to google (v3)
 *  gmapKey: only necessary when using google2 service
 *  leafletCss: optional custom Leaflet CSS URL when using leaflet service
 *  leafletJs: optional custom Leaflet JS URL when using leaflet service
 *  mapPrefix <String>: Which host to find Timeline, defaults to
 *    "http://api.simile-widgets.org"
 */

Exhibit.onjQueryLoaded(function() {
    var loader;
    loader = function() {
        var javascriptFiles, cssFiles, paramTypes, url, scriptURLs, cssURLs, ajaxURLs, i, delayID, finishedLoading, localesToLoad
        , proto = document.location.protocol === "https:" ?
            "https:" : "http:";
        delayID = Exhibit.generateDelayID();
        Exhibit.jQuery(document).trigger(
            "delayCreation.exhibit",
            delayID
        );
        
        Exhibit.MapExtension = {
            "params": {
                "bundle": true,
                "gmapKey": null,
                "service": "google",
                "leafletCss": "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
                "leafletJs": "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
                "mapPrefix": proto + "//api.simile-widgets.org"
            },
            "urlPrefix": null,
            "markerUrlPrefix" :"http://service.simile-widgets.org/painter/painter?",
            "initialized": false, // used in the view
            "hasCanvas": false, // used in the view
            "locales": [
                "en",
                "de",
                "es",
                "fr",
                "nl",
                "sv"
            ],
            "gmapCallback": function() { }, // so google maps v3 will load
            "_CORSWarned": false // used in the view
        };
        // Only the shared files are listed here. The service-
        // specific files are loaded with the service-specific library.
        javascriptFiles = [
            "canvas.js",
            "painter.js",
            "marker.js"
        ];
        cssFiles = [
            "map-view.css"
        ];
        paramTypes = {
            "bundle": Boolean,
            "service": String,
            "gmapKey": String,
            "leafletCss": String,
            "leafletJs": String,
            "mapPrefix": String
        };
        
        if (Exhibit.params.dev) {
            Exhibit.MapExtension.params.bundle = false;
        }

        if (typeof Exhibit_MapExtension_urlPrefix === "string") {
            Exhibit.MapExtension.urlPrefix = Exhibit_MapExtension_urlPrefix;
            if (typeof Exhibit_MapExtension_parameters !== "undefined") {
                Exhibit.parseURLParameters(
                    Exhibit_MapExtension_parameters,
                    Exhibit.MapExtension.params,
                    paramTypes
                );
            }
        } else {
            url = Exhibit.findScript(document, "/map-extension.js");
            if (url === null) {
                Exhibit.Debug.exception(new Error("Failed to derive URL prefix for SIMILE Exhibit Map Extension files"));
                return;
            }
            Exhibit.MapExtension.urlPrefix = url.substr(0, url.indexOf("map-extension.js"));
            
            Exhibit.parseURLParameters(
                url,
                Exhibit.MapExtension.params,
                paramTypes
            );
        }
        
        scriptURLs = [];
        cssURLs = [];
        var APIKey = Exhibit.jQuery('link[rel=exhibit-extension][data-ex-apikey]').data("ex-apikey") ? Exhibit.jQuery('link[rel=exhibit-extension][data-ex-apikey]').data("ex-apikey") : Exhibit.jQuery('link[rel=exhibit-extension][data-apikey]').data("apikey");
        var keyString = APIKey ? "key=" + APIKey + "&" : "";
        if (Exhibit.MapExtension.params.service === "leaflet") {
            if (typeof L === "undefined") {
                cssURLs.push(Exhibit.MapExtension.params.leafletCss);
                scriptURLs.push(Exhibit.MapExtension.params.leafletJs);
            }
            if (!Exhibit.MapExtension.params.bundle) {
                javascriptFiles.push("leaflet-map-view.js");
            }
        } else if (Exhibit.MapExtension.params.service === "google2" &&
                   typeof GMap2 === "undefined") {
            if (typeof Exhibit.params.gmapKey !== "undefined") {
                scriptURLs.push(proto + "//maps.google.com/maps?" + keyString + "callback=Exhibit.MapExtension.gmapCallback&async=2" + Exhibit.params.gmapKey);
            } else if (typeof Exhibit.MapExtension.params.gmapKey !== "undefined") {
                scriptURLs.push(proto + "//maps.google.com/maps?" + keyString + "callback=Exhibit.MapExtension.gmapCallback&async=2" + Exhibit.MapExtension.params.gmapKey);
            } else {
                scriptURLs.push(proto + "//maps.google.com/maps?" + keyString + "callback=Exhibit.MapExtension.gmapCallback&async=2");
            }
            if (!Exhibit.MapExtension.params.bundle) {
                javascriptFiles.push("google-maps-v2-view.js");
            }
        } else {
            // if author is referring to an unknown service, default to google
            if (typeof google === "undefined" ||
                (typeof google !== "undefined" && typeof google.map === "undefined")) {
                scriptURLs.push(proto + "//maps.googleapis.com/maps/api/js?" + keyString + "callback=Exhibit.MapExtension.gmapCallback");
                if (!Exhibit.MapExtension.params.bundle) {
                    javascriptFiles.push("map-view.js");
                }
            }
        }
        
        // @@@ ideally these bundles would be service-specific instead of
        // loading everything
        if (Exhibit.MapExtension.params.bundle) {
            scriptURLs.push(Exhibit.MapExtension.urlPrefix + "map-extension-bundle.js");
            cssURLs.push(Exhibit.MapExtension.urlPrefix + "styles/map-extension-bundle.css");
        } else {
            Exhibit.prefixURLs(scriptURLs, Exhibit.MapExtension.urlPrefix + "scripts/", javascriptFiles);
            Exhibit.prefixURLs(cssURLs, Exhibit.MapExtension.urlPrefix + "styles/", cssFiles);
        }
        
        localesToLoad = Exhibit.Localization.getLoadableLocales(Exhibit.MapExtension.locales);
        for (i = 0; i < localesToLoad.length; i++) {
            scriptURLs.push(Exhibit.MapExtension.urlPrefix + "locales/" + localesToLoad[i] + "/locale.js");
        }

        if (Exhibit.MapExtension.params.service === "leaflet") {
            pollLoading = function() {
                if (typeof L === "undefined") {
                    setTimeout(pollLoading, 200);
                } else {
                    Exhibit.jQuery(document).trigger("delayFinished.exhibit", delayID);
                }
            };
            pollLoading();
        } else if (Exhibit.MapExtension.params.service === "google") {//v3
            Exhibit.MapExtension.gmapCallback = function () {
                Exhibit.jQuery(document).trigger("delayFinished.exhibit", delayID);
            }
        } else {
            pollLoading = function() {
                if ((typeof google === "undefined" ||
                     (typeof google !== "undefined" && typeof google.maps === "undefined")) &&
                    typeof GMap2 === "undefined") {
                    setTimeout(pollLoading, 500);
                } else {
                    Exhibit.jQuery(document).trigger("delayFinished.exhibit", delayID);
                }
            };
            pollLoading();
        }

        Exhibit.includeCssFiles(document, null, cssURLs);
        Exhibit.includeJavascriptFiles(null, scriptURLs);

    };

    Exhibit.jQuery(document).one("loadExtensions.exhibit", loader);
});
