const mapWidth=1200, mapHeight=660;
function isValidPart(part) {
  return typeof part?.name === 'string' && part.name.trim() && part.name.length <= 45 &&
    Number.isFinite(part.lengthM) && part.lengthM > 0 &&
    Number.isInteger(part.count) && part.count > 0 && part.count <= 200;
}
function consistLength(vehicles) {
  return Math.round(vehicles.reduce((sum, vehicle) => sum + vehicle.lengthM * vehicle.count, 0) * 100) / 100;
}
export function readLayout(raw) {
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.tracks)) throw Error('Dateiformat');
  const ids = new Set();
  const loadedTracks = data.tracks.map(track => {
    const id = typeof track.id === 'string' ? track.id.trim() : '';
    const key = id.toLowerCase().replace(/\s+/g,'-');
    const length = track.usableLengthM;
    const validLength = length === null || (Number.isFinite(length) && length > 0);
    const validPoints = Array.isArray(track.points) && track.points.length >= 2 &&
      track.points.every(point => Array.isArray(point) && point.length === 2 &&
        point.every(Number.isFinite) && point[0] >= 0 && point[0] <= mapWidth &&
        point[1] >= 0 && point[1] <= mapHeight) &&
      track.points.some(([x,y]) => x !== track.points[0][0] || y !== track.points[0][1]);
    if (!id || id.length > 20 || ids.has(key) || !validLength || !validPoints ||
      !Array.isArray(track.vehicles)) throw Error('Gleisdaten');
    ids.add(key);
    const vehicles = track.vehicles.map(train => {
      if (typeof train.number !== 'string' || !train.number.trim() ||
        !Number.isFinite(train.lengthM) || train.lengthM <= 0) throw Error('Zugdaten');

      const parts = train.parts ?? [];
      if (!Array.isArray(parts) || !parts.every(isValidPart)) throw Error('Verband');
      return {number:train.number.slice(0,45),lengthM:parts.length ? consistLength(parts) : train.lengthM,
        status:'Abgestellt',note:'',parts};
    });
    return {id,note: typeof track.note === 'string' ? track.note.slice(0,500) : '',label: typeof track.label === 'string' ? track.label.slice(0,60) : '',area:'Eigener Gleisplan',usableLengthM:length,points:track.points,vehicles};
  });
  const loadedZones = data.zones ?? [];
  if (!Array.isArray(loadedZones) || loadedZones.some(zone =>
    typeof zone?.name !== 'string' || !zone.name.trim() || zone.name.length > 60 ||
    ![zone.x,zone.y,zone.width,zone.height].every(Number.isFinite) ||
    zone.x < 0 || zone.y < 0 || zone.width <= 0 || zone.height <= 0 ||
    zone.x+zone.width > mapWidth || zone.y+zone.height > mapHeight)) throw Error('Zonen');
  return {tracks:loadedTracks,zones:loadedZones.map(zone=>({...zone,note:typeof zone.note==='string'?zone.note.slice(0,500):''}))};
}
