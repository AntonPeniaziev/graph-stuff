import { useState, useEffect, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import './App.css'

const STORAGE_KEY = 'poi-map-data'

const CATEGORIES = [
  { value: 'restaurant', label: 'Restaurant', color: '#e74c3c' },
  { value: 'hotel', label: 'Hotel', color: '#3498db' },
  { value: 'attraction', label: 'Attraction', color: '#f39c12' },
  { value: 'shop', label: 'Shop', color: '#9b59b6' },
  { value: 'transport', label: 'Transport', color: '#1abc9c' },
  { value: 'other', label: 'Other', color: '#95a5a6' },
]

function createIcon(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" fill="${color}"/>
    <circle cx="12" cy="12" r="5" fill="white"/>
  </svg>`
  return L.divIcon({
    html: svg,
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -36],
    className: '',
  })
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng)
    },
  })
  return null
}

function POIForm({ latlng, onSubmit, onCancel }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('other')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({
      id: Date.now(),
      name: name.trim(),
      description: description.trim(),
      category,
      lat: latlng.lat,
      lng: latlng.lng,
    })
  }

  return (
    <div className="poi-form-overlay" onClick={onCancel}>
      <form className="poi-form" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <h3>Add Point of Interest</h3>
        <label>Name *</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Central Park"
          autoFocus
          required
        />
        <label>Category</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <label>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional description..."
        />
        <div className="poi-item-coords">
          {latlng.lat.toFixed(6)}, {latlng.lng.toFixed(6)}
        </div>
        <div className="poi-form-buttons">
          <button type="button" className="btn-cancel" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn-add">Add POI</button>
        </div>
      </form>
    </div>
  )
}

function App() {
  const [pois, setPois] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : []
  })
  const [pendingLatLng, setPendingLatLng] = useState(null)
  const [notification, setNotification] = useState(null)

  const showNotification = useCallback((message) => {
    setNotification(message)
    setTimeout(() => setNotification(null), 2000)
  }, [])

  const handleMapClick = useCallback((latlng) => {
    setPendingLatLng(latlng)
  }, [])

  const handleAddPOI = useCallback((poi) => {
    setPois((prev) => [...prev, poi])
    setPendingLatLng(null)
    showNotification('POI added!')
  }, [showNotification])

  const handleDeletePOI = useCallback((id) => {
    setPois((prev) => prev.filter((p) => p.id !== id))
  }, [])

  const handleSave = useCallback(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pois))
    showNotification('Saved to local storage!')
  }, [pois, showNotification])

  const handleExport = useCallback(() => {
    const geojson = {
      type: 'FeatureCollection',
      features: pois.map((poi) => ({
        type: 'Feature',
        properties: { name: poi.name, description: poi.description, category: poi.category },
        geometry: { type: 'Point', coordinates: [poi.lng, poi.lat] },
      })),
    }
    const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'pois.geojson'
    a.click()
    URL.revokeObjectURL(url)
    showNotification('Exported as GeoJSON!')
  }, [pois, showNotification])

  const handleClear = useCallback(() => {
    if (pois.length === 0) return
    setPois([])
    localStorage.removeItem(STORAGE_KEY)
    showNotification('All POIs cleared')
  }, [pois, showNotification])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pois))
  }, [pois])

  const getCategoryColor = (category) => {
    return CATEGORIES.find((c) => c.value === category)?.color || '#95a5a6'
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>POI Map</h2>
          <p>Click on the map to add points of interest</p>
        </div>
        <div className="sidebar-actions">
          <button className="btn-save" onClick={handleSave}>Save</button>
          <button className="btn-export" onClick={handleExport}>Export</button>
          <button className="btn-clear" onClick={handleClear}>Clear</button>
        </div>
        <div className="poi-list">
          {pois.length === 0 ? (
            <div className="poi-list-empty">
              No POIs yet. Click on the map to add one.
            </div>
          ) : (
            pois.map((poi) => (
              <div key={poi.id} className="poi-item">
                <div className="poi-item-header">
                  <span className="poi-item-name" style={{ color: getCategoryColor(poi.category) }}>
                    {poi.name}
                  </span>
                  <button
                    className="poi-item-delete"
                    onClick={() => handleDeletePOI(poi.id)}
                    title="Delete POI"
                  >
                    x
                  </button>
                </div>
                {poi.description && (
                  <div className="poi-item-description">{poi.description}</div>
                )}
                <div className="poi-item-coords">
                  {poi.lat.toFixed(6)}, {poi.lng.toFixed(6)}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      <div className="map-container">
        <MapContainer center={[40.7128, -74.006]} zoom={13} scrollWheelZoom={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onMapClick={handleMapClick} />
          {pois.map((poi) => (
            <Marker
              key={poi.id}
              position={[poi.lat, poi.lng]}
              icon={createIcon(getCategoryColor(poi.category))}
            >
              <Popup>
                <strong>{poi.name}</strong>
                {poi.description && <br />}
                {poi.description}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {pendingLatLng && (
        <POIForm
          latlng={pendingLatLng}
          onSubmit={handleAddPOI}
          onCancel={() => setPendingLatLng(null)}
        />
      )}

      {notification && <div className="notification">{notification}</div>}
    </div>
  )
}

export default App
