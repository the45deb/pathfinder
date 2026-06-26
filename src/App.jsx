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

const DEFAULT_CENTER = {
  lat: 25.9873,
  lng: -98.0945,
};

const RADIUS_OPTIONS = [
  { label: "500 m", value: 500 },
  { label: "1 km", value: 1000 },
  { label: "2 km", value: 2000 },
  { label: "3 km", value: 3000 },
  { label: "5 km", value: 5000 },
];

function App() {
  const [userPosition, setUserPosition] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] =
    useState(DEFAULT_CATEGORY_ID);
  const [radius, setRadius] = useState(1000);
  const [places, setPlaces] = useState([]);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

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

  async function getCurrentLocation() {
    setErrorMessage("");
    setIsGettingLocation(true);

    if (!navigator.geolocation) {
      setIsGettingLocation(false);
      setErrorMessage("Tu navegador no soporta geolocalización.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserPosition({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setIsGettingLocation(false);
      },
      () => {
        setIsGettingLocation(false);
        setErrorMessage(
          "No se pudo obtener tu ubicación. Activa el permiso de ubicación o busca desde la posición por defecto."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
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

      setPlaces(results);

      if (results.length === 0) {
        setErrorMessage(
          "No encontré lugares para ese filtro dentro del radio seleccionado."
        );
      }
    } catch (error) {
      console.error(error);
      setErrorMessage(
        "Ocurrió un error al buscar lugares. Intenta con otro radio o categoría."
      );
    } finally {
      setIsSearching(false);
    }
  }

  function openInGoogleMaps(place) {
    const url = `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const mapCenter = userPosition || DEFAULT_CENTER;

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

        <div className="results-card">
          <div className="results-header">
            <h2>Resultados</h2>
            <span>{sortedPlaces.length}</span>
          </div>

          {sortedPlaces.length === 0 && !isSearching && (
            <p className="empty-message">
              Selecciona una categoría y presiona “Buscar lugares”.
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

                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => openInGoogleMaps(place)}
                >
                  Abrir
                </button>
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
          <MapUpdater center={mapCenter} />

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

          <Marker position={[mapCenter.lat, mapCenter.lng]} icon={userLocationIcon}>
            <Popup>Tu ubicación de búsqueda</Popup>
          </Marker>

          {sortedPlaces.map((place) => (
              <Marker key={place.id} position={[place.lat, place.lng]} icon={placeIcon}>  
              <Popup>
                <strong>{place.name}</strong>
                <br />
                {formatDistance(place.distance)} de distancia
                <br />
                <button
                  type="button"
                  className="popup-button"
                  onClick={() => openInGoogleMaps(place)}
                >
                  Abrir en Google Maps
                </button>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </section>
    </main>
  );
}

function MapUpdater({ center }) {
  const map = useMap();

  useEffect(() => {
    map.setView([center.lat, center.lng], 14);
  }, [center, map]);

  return null;
}

export default App;