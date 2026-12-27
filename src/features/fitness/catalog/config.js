export const CATALOG_TYPES = ["sports", "exercises", "locations", "devices", "labels"];

export const CATALOG = {
  sports: { label: "Sports", singular: "sport", extraFields: [] },
  exercises: { label: "Exercises", singular: "exercise", extraFields: [] },
  locations: { label: "Locations", singular: "location", extraFields: [] },
  devices: {
    label: "Devices",
    singular: "device",
    extraFields: [
      { key: "manufacturer", label: "Manufacturer" },
      { key: "model", label: "Model" },
    ],
  },
  labels: { label: "Labels", singular: "label", extraFields: [] },
};

export const isCatalogType = (value) => CATALOG_TYPES.includes(value);
