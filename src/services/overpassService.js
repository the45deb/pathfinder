const OVERPASS_ENDPOINT = "https://overpass-api.de/api/interpreter";

export async function searchNearbyPlaces({ lat, lng, radius, category }) {
  const query = buildOverpassQuery({ lat, lng, radius, category });

  const response = await fetch(OVERPASS_ENDPOINT, {
    method: "POST",
    body: query,
    headers: {
      "Content-Type": "text/plain;charset=UTF-8",
    },
  });

  if (!response.ok) {
    throw new Error("No se pudo consultar Overpass API.");
  }

  const data = await response.json();

  return normalizeOverpassElements(data.elements, category);
}

function buildOverpassQuery({ lat, lng, radius, category }) {
  const blocks = category.tags
    .map((tag) => {
      const filter = `["${tag.key}"="${tag.value}"]`;

      return `
        node${filter}(around:${radius},${lat},${lng});
        way${filter}(around:${radius},${lat},${lng});
        relation${filter}(around:${radius},${lat},${lng});
      `;
    })
    .join("\n");

  return `
    [out:json][timeout:25];
    (
      ${blocks}
    );
    out center tags;
  `;
}

function normalizeOverpassElements(elements, category) {
  const normalized = elements
    .map((element) => {
      const lat = element.lat ?? element.center?.lat;
      const lng = element.lon ?? element.center?.lon;

      if (!lat || !lng) {
        return null;
      }

      const name = element.tags?.name || "Lugar sin nombre";

      return {
        id: `${element.type}-${element.id}`,
        osmId: element.id,
        osmType: element.type,
        name,
        lat,
        lng,
        tags: element.tags || {},
      };
    })
    .filter(Boolean);

  if (!category.nameKeywords?.length) {
    return normalized;
  }

  return normalized.filter((place) => {
    const name = place.name.toLowerCase();

    return category.nameKeywords.some((keyword) =>
      name.includes(keyword.toLowerCase())
    );
  });
}