import L from "leaflet";

const WindsurfIcon = new L.Icon({
  iconUrl: new URL("../../assets/img/windsurfing.png", import.meta.url).toString(),
  iconRetinaUrl: new URL("../../assets/img/windsurfing.png", import.meta.url).toString(),
  iconAnchor: [0, 75],
  popupAnchor: null,
  shadowUrl: null,
  shadowSize: null,
  shadowAnchor: null,
  iconSize: new L.Point(75, 75),
});

export { WindsurfIcon };
