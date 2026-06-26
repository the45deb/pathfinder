const NOMINATIM_ENDPOINT = "https://nominatim.openstreetmap.org/search";

const PREFERRED_PLACE_TYPES = [
  "city",
  "town",
  "village",
  "hamlet",
  "suburb",
  "neighbourhood",
  "quarter",
];

export async function searchLocationSuggestions(query) {
  const cleanQuery = query.trim();

  if (cleanQuery.length < 3) {
    return [];
  }

  const params = new URLSearchParams({
    q: cleanQuery,
    format: "json",
    limit: "10",
    addressdetails: "1",
    namedetails: "1",
    dedupe: "0",
    countrycodes: "mx,us",
    "accept-language": "es",
  });

  const response = await fetch(`${NOMINATIM_ENDPOINT}?${params.toString()}`);

  if (!response.ok) {
    throw new Error("No se pudo buscar la ubicación.");
  }

  const results = await response.json();

  return results
    .map((result) => ({
      id: result.place_id,
      lat: Number(result.lat),
      lng: Number(result.lon),
      displayName: result.display_name,
      type: result.type,
      osmClass: result.class,
      addressType: result.addresstype,
      importance: result.importance ?? 0,
      score: getSuggestionScore(result),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

function getSuggestionScore(result) {
  let score = 0;

  const type = result.type || "";
  const osmClass = result.class || "";
  const addressType = result.addresstype || "";
  const importance = result.importance ?? 0;

  if (osmClass === "place") {
    score += 100;
  }

  if (PREFERRED_PLACE_TYPES.includes(type)) {
    score += 80;
  }

  if (PREFERRED_PLACE_TYPES.includes(addressType)) {
    score += 60;
  }

  if (type === "administrative" || osmClass === "boundary") {
    score -= 90;
  }

  if (addressType === "municipality" || addressType === "county") {
    score -= 60;
  }

  score += importance * 10;

  return score;
}