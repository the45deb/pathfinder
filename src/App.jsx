import { useEffect, useMemo, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";

import { CATEGORIES, DEFAULT_CATEGORY_ID } from "./data/categories";
import { searchNearbyPlaces } from "./services/overpassService";
import { calculateDistanceInMeters, formatDistance } from "./utils/geo";
import { searchLocationSuggestions } from "./services/geocodingService";

const userLocationIcon = L.divIcon({
  className: "custom-marker user-location-marker",
  html: "<span></span>",
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12],
});

const placeIcon = L.divIcon({
  className: "custom-marker place-marker",
  html: "<span></span>",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -9],
});

const favoriteIcon = L.divIcon({
  className: "custom-marker favorite-marker",
  html: "<span></span>",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -11],
});

const DEFAULT_CENTER = {
  lat: 25.9873,
  lng: -98.0945,
};

const FAVORITES_STORAGE_KEY = "pathfinder_favorites";

const RADIUS_OPTIONS = [
  { label: "500 m", value: 500 },
  { label: "1 km", value: 1000 },
  { label: "2 km", value: 2000 },
  { label: "3 km", value: 3000 },
  { label: "5 km", value: 5000 },
];

function App() {
  const [focusedPlace, setFocusedPlace] = useState(null);
  const [favoritePlaces, setFavoritePlaces] = useState([]);
  const [userPosition, setUserPosition] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] =
    useState(DEFAULT_CATEGORY_ID);
  const [radius, setRadius] = useState(1000);
  const [places, setPlaces] = useState([]);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [locationStatus, setLocationStatus] = useState("default");
  const [lastSearchInfo, setLastSearchInfo] = useState(null);
  const [locationQuery, setLocationQuery] = useState("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [selectedLocationName, setSelectedLocationName] = useState("");

  const selectedCategory = useMemo(() => {
    return (
      CATEGORIES.find((category) => category.id === selectedCategoryId) ||
      CATEGORIES[0]
    );
  }, [selectedCategoryId]);

  const sortedPlaces = useMemo(() => {
    if (!userPosition) {
      return [];
    }

    return places
      .map((place) => ({
        ...place,
        distance: calculateDistanceInMeters(userPosition, {
          lat: place.lat,
          lng: place.lng,
        }),
      }))
      .sort((a, b) => a.distance - b.distance);
  }, [places, userPosition]);

  useEffect(() => {
    getCurrentLocation();
  }, []);
  useEffect(() => {
    const cleanQuery = locationQuery.trim();

    if (cleanQuery.length < 3) {
      setLocationSuggestions([]);
      return;
    }

    let isActive = true;

    const timeoutId = setTimeout(async () => {
      try {
        setIsSearchingLocation(true);
        setErrorMessage("");

        const suggestions = await searchLocationSuggestions(cleanQuery);

        if (isActive) {
          setLocationSuggestions(suggestions);
        }
      } catch (error) {
        console.error(error);

        if (isActive) {
          setLocationSuggestions([]);
          setErrorMessage("No se pudieron cargar sugerencias de ubicación.");
        }
      } finally {
        if (isActive) {
          setIsSearchingLocation(false);
        }
      }
    }, 500);

    return () => {
      isActive = false;
      clearTimeout(timeoutId);
    };
  }, [locationQuery]);
  useEffect(() => {
    const storedFavorites = localStorage.getItem(FAVORITES_STORAGE_KEY);

    if (!storedFavorites) {
      return;
    }

    try {
      const parsedFavorites = JSON.parse(storedFavorites);

      if (Array.isArray(parsedFavorites)) {
        setFavoritePlaces(parsedFavorites);
      }
    } catch (error) {
      console.error("Error loading favorites:", error);
      localStorage.removeItem(FAVORITES_STORAGE_KEY);
    }
  }, []);

  async function getCurrentLocation() {
    setErrorMessage("");
    setIsGettingLocation(true);

    if (!navigator.geolocation) {
      setIsGettingLocation(false);
      setLocationStatus("unsupported");
      setErrorMessage("Tu navegador no soporta geolocalización.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserPosition({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });

        setLocationStatus("detected");
        setIsGettingLocation(false);
      },
      (error) => {
        console.warn("Geolocation error:", error);

        setIsGettingLocation(false);
        setLocationStatus("default");

        if (error.code === error.PERMISSION_DENIED) {
          setErrorMessage(
            "Permiso de ubicación denegado. Activa la ubicación para localhost en tu navegador.",
          );
          return;
        }

        if (error.code === error.POSITION_UNAVAILABLE) {
          setErrorMessage(
            "Tu ubicación no está disponible. Revisa que Windows tenga activados los servicios de ubicación.",
          );
          return;
        }

        if (error.code === error.TIMEOUT) {
          setErrorMessage(
            "La ubicación tardó demasiado en responder. Intenta de nuevo.",
          );
          return;
        }

        setErrorMessage(
          "No se pudo obtener tu ubicación. Revisa permisos del navegador y ubicación de Windows.",
        );
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      },
    );
  }

  function handleLocationSearch(event) {
    event.preventDefault();

    if (locationSuggestions.length > 0) {
      handleSelectLocation(locationSuggestions[0]);
      return;
    }

    setErrorMessage(
      "Escribe una ciudad o zona y selecciona una opción de la lista.",
    );
  }

  function handleSelectLocation(location) {
    setUserPosition({
      lat: location.lat,
      lng: location.lng,
    });

    setSelectedLocationName(location.displayName);
    setLocationQuery(location.displayName);
    setLocationSuggestions([]);
    setLocationStatus("manual");
    setPlaces([]);
    setLastSearchInfo(null);
    setErrorMessage("");
  }

  async function handleSearch() {
    const center = userPosition || DEFAULT_CENTER;

    try {
      setErrorMessage("");
      setIsSearching(true);
      setPlaces([]);

      const results = await searchNearbyPlaces({
        lat: center.lat,
        lng: center.lng,
        radius,
        category: selectedCategory,
      });

      setLastSearchInfo({
        categoryLabel: selectedCategory.label,
        radius,
      });

      setPlaces(results);

      if (results.length === 0) {
        setErrorMessage(
          "No encontré lugares para ese filtro dentro del radio seleccionado.",
        );
      }
    } catch (error) {
      console.error(error);
      setErrorMessage(
        "Ocurrió un error al buscar lugares. Intenta con otro radio o categoría.",
      );
    } finally {
      setIsSearching(false);
    }
  }

  function focusPlaceOnMap(place) {
    setFocusedPlace({
      id: place.id,
      lat: place.lat,
      lng: place.lng,
    });
  }

  function openInGoogleMaps(place) {
    const url = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function saveFavorites(nextFavorites) {
    setFavoritePlaces(nextFavorites);
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
  }

  function isFavorite(placeId) {
    return favoritePlaces.some((favorite) => favorite.id === placeId);
  }

  function toggleFavorite(place) {
    const placeAlreadySaved = isFavorite(place.id);

    if (placeAlreadySaved) {
      const nextFavorites = favoritePlaces.filter(
        (favorite) => favorite.id !== place.id,
      );

      saveFavorites(nextFavorites);
      return;
    }

    const nextFavorite = {
      id: place.id,
      osmId: place.osmId,
      osmType: place.osmType,
      name: place.name,
      lat: place.lat,
      lng: place.lng,
      tags: place.tags,
      savedAt: new Date().toISOString(),
    };

    saveFavorites([nextFavorite, ...favoritePlaces]);
  }

  const mapCenter = userPosition || DEFAULT_CENTER;

  function getLocationStatusText() {
    if (isGettingLocation) {
      return "Obteniendo ubicación...";
    }

    if (locationStatus === "detected") {
      return "Ubicación detectada correctamente";
    }

    if (locationStatus === "manual") {
      return "Usando ubicación buscada manualmente";
    }

    if (locationStatus === "unsupported") {
      return "Geolocalización no soportada";
    }

    return "Usando ubicación por defecto";
  }

  function getLocationStatusClass() {
    if (locationStatus === "detected") {
      return "location-status location-status-success";
    }

    if (locationStatus === "manual") {
      return "location-status location-status-success";
    }

    if (locationStatus === "unsupported") {
      return "location-status location-status-warning";
    }

    return "location-status location-status-default";
  }

  return (
    <main className="app-shell">
      <section className="sidebar">
        <div className="brand-card">
          <span className="brand-badge">Pathfinder</span>
          <h1>Encuentra solo lo que necesitas cerca de ti.</h1>
          <p>
            Filtra lugares por categoría y radio para evitar mapas saturados.
          </p>
        </div>

        <div className="control-card">
          <form
            onSubmit={handleLocationSearch}
            className="location-search-form"
          >
            <label htmlFor="locationQuery" className="form-label">
              Buscar ciudad o zona
            </label>

            <div className="location-search-wrapper">
              <div className="location-search-grid">
                <input
                  id="locationQuery"
                  type="text"
                  className="form-control"
                  placeholder="Ej. Río Bravo, Tamaulipas"
                  value={locationQuery}
                  onChange={(event) => {
                    setLocationQuery(event.target.value);
                    setSelectedLocationName("");
                  }}
                  autoComplete="off"
                />

                <button
                  type="submit"
                  className="btn btn-outline-light"
                  disabled={isSearchingLocation}
                >
                  {isSearchingLocation ? "Buscando..." : "Usar"}
                </button>
              </div>

              {locationSuggestions.length > 0 && !selectedLocationName && (
                <div className="location-suggestions">
                  {locationSuggestions.map((location) => (
                    <button
                      key={location.id}
                      type="button"
                      className="location-suggestion-item"
                      onClick={() => handleSelectLocation(location)}
                    >
                      <span>{location.displayName}</span>
                      <small>
                        {location.osmClass} · {location.type} · Lat:{" "}
                        {location.lat.toFixed(4)} · Lng:{" "}
                        {location.lng.toFixed(4)}
                      </small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </form>

          <hr className="control-divider" />
          <label htmlFor="category" className="form-label">
            ¿Qué quieres buscar?
          </label>
          <select
            id="category"
            className="form-select"
            value={selectedCategoryId}
            onChange={(event) => setSelectedCategoryId(event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>

          <label htmlFor="radius" className="form-label mt-3">
            Radio de búsqueda
          </label>
          <select
            id="radius"
            className="form-select"
            value={radius}
            onChange={(event) => setRadius(Number(event.target.value))}
          >
            {RADIUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <div className="button-grid mt-3">
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={getCurrentLocation}
              disabled={isGettingLocation}
            >
              {isGettingLocation ? "Ubicando..." : "Usar mi ubicación"}
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSearch}
              disabled={isSearching}
            >
              {isSearching ? "Buscando..." : "Buscar lugares"}
            </button>
          </div>

          {errorMessage && (
            <div className="alert alert-warning mt-3 mb-0">{errorMessage}</div>
          )}
        </div>
        <div className={getLocationStatusClass()}>
          <span>{getLocationStatusText()}</span>
          <small>
            Lat: {mapCenter.lat.toFixed(4)} · Lng: {mapCenter.lng.toFixed(4)}
          </small>
        </div>

        <div className="results-card">
          <div className="results-header">
            <h2>Resultados</h2>
            <span>{sortedPlaces.length}</span>
          </div>

          {sortedPlaces.length === 0 && !isSearching && (
            <p className="empty-message">
              {lastSearchInfo
                ? `No hay resultados visibles para ${lastSearchInfo.categoryLabel} dentro de ${formatDistance(
                    lastSearchInfo.radius,
                  )}. Intenta aumentar el radio o elegir otra categoría.`
                : "Selecciona una categoría y presiona “Buscar lugares”."}
            </p>
          )}

          {isSearching && (
            <p className="empty-message">Consultando lugares cercanos...</p>
          )}

          <div className="results-list">
            {sortedPlaces.map((place) => (
              <article key={place.id} className="place-card">
                <div>
                  <h3>{place.name}</h3>
                  <p>{formatDistance(place.distance)} de distancia</p>
                </div>

                <div className="place-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={() => focusPlaceOnMap(place)}
                  >
                    Ver
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={() => toggleFavorite(place)}
                  >
                    {isFavorite(place.id) ? "Guardado" : "Guardar"}
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => openInGoogleMaps(place)}
                  >
                    Abrir
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="results-card favorites-card">
          <div className="results-header">
            <h2>Favoritos</h2>
            <span>{favoritePlaces.length}</span>
          </div>

          {favoritePlaces.length === 0 && (
            <p className="empty-message">
              Guarda lugares para encontrarlos rápido después.
            </p>
          )}

          <div className="results-list">
            {favoritePlaces.map((favorite) => (
              <article key={favorite.id} className="place-card">
                <div>
                  <h3>{favorite.name}</h3>
                  <p>
                    Lat: {favorite.lat.toFixed(4)} · Lng:{" "}
                    {favorite.lng.toFixed(4)}
                  </p>
                </div>

                <div className="place-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={() => focusPlaceOnMap(favorite)}
                  >
                    Ver
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={() => toggleFavorite(favorite)}
                  >
                    Quitar
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => openInGoogleMaps(favorite)}
                  >
                    Abrir
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="map-panel">
        <MapContainer
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={14}
          className="map-container"
        >
          <MapUpdater center={mapCenter} focusedPlace={focusedPlace} />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Circle
            center={[mapCenter.lat, mapCenter.lng]}
            radius={radius}
            pathOptions={{
              color: "#2563eb",
              fillColor: "#2563eb",
              fillOpacity: 0.12,
            }}
          />

          <Marker
            position={[mapCenter.lat, mapCenter.lng]}
            icon={userLocationIcon}
          >
            <Popup>Tu ubicación de búsqueda</Popup>
          </Marker>

          {sortedPlaces.map((place) => (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={placeIcon}
            >
              <Popup>
                <strong>{place.name}</strong>
                <br />
                {formatDistance(place.distance)} de distancia
                <br />
                <div className="popup-actions">
                  <button
                    type="button"
                    className="popup-button popup-button-secondary"
                    onClick={() => toggleFavorite(place)}
                  >
                    {isFavorite(place.id)
                      ? "Quitar favorito"
                      : "Guardar favorito"}
                  </button>

                  <button
                    type="button"
                    className="popup-button"
                    onClick={() => openInGoogleMaps(place)}
                  >
                    Abrir en Google Maps
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
          {favoritePlaces
            .filter(
              (favorite) =>
                !sortedPlaces.some((place) => place.id === favorite.id),
            )
            .map((favorite) => (
              <Marker
                key={`favorite-${favorite.id}`}
                position={[favorite.lat, favorite.lng]}
                icon={favoriteIcon}
              >
                <Popup>
                  <strong>{favorite.name}</strong>
                  <br />
                  Favorito guardado
                  <div className="popup-actions">
                    <button
                      type="button"
                      className="popup-button popup-button-secondary"
                      onClick={() => toggleFavorite(favorite)}
                    >
                      Quitar favorito
                    </button>

                    <button
                      type="button"
                      className="popup-button"
                      onClick={() => openInGoogleMaps(favorite)}
                    >
                      Abrir en Google Maps
                    </button>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </section>
    </main>
  );
}

function MapUpdater({ center, focusedPlace }) {
  const map = useMap();

  useEffect(() => {
    map.setView([center.lat, center.lng], 14);
  }, [center, map]);

  useEffect(() => {
    if (!focusedPlace) {
      return;
    }

    map.flyTo([focusedPlace.lat, focusedPlace.lng], 17, {
      animate: true,
      duration: 0.8,
    });
  }, [focusedPlace, map]);

  return null;
}

export default App;
