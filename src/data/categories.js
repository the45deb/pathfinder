export const CATEGORIES = [
  {
    id: "pharmacy",
    label: "Farmacias",
    tags: [{ key: "amenity", value: "pharmacy" }],
  },
  {
    id: "atm",
    label: "Cajeros",
    tags: [{ key: "amenity", value: "atm" }],
  },
  {
    id: "fuel",
    label: "Gasolineras",
    tags: [{ key: "amenity", value: "fuel" }],
  },
  {
    id: "hospital",
    label: "Hospitales",
    tags: [{ key: "amenity", value: "hospital" }],
  },
  {
    id: "clinic",
    label: "Clínicas",
    tags: [{ key: "amenity", value: "clinic" }],
  },
  {
    id: "restaurant",
    label: "Restaurantes",
    tags: [
      { key: "amenity", value: "restaurant" },
      { key: "amenity", value: "fast_food" },
    ],
  },
  {
    id: "tacos",
    label: "Taquerías / tacos",
    tags: [
      { key: "amenity", value: "restaurant" },
      { key: "amenity", value: "fast_food" },
    ],
    nameKeywords: ["taco", "tacos", "taqueria", "taquería"],
  },
  {
    id: "car_repair",
    label: "Talleres mecánicos",
    tags: [{ key: "shop", value: "car_repair" }],
  },
  {
    id: "veterinary",
    label: "Veterinarias",
    tags: [{ key: "amenity", value: "veterinary" }],
  },
  {
    id: "parking",
    label: "Estacionamientos",
    tags: [{ key: "amenity", value: "parking" }],
  },
];

export const DEFAULT_CATEGORY_ID = "pharmacy";