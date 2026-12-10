import { useEffect, useRef, useState } from 'react'

import { directionsUrl, gurdwaras, northeastern } from '../data/gurdwaras'
import './GurdwaraMap.css'

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

function popupContent({ title, address, scheduleId }) {
    const root = document.createElement('div')
    root.className = 'gmap-popup'

    const heading = document.createElement('strong')
    heading.textContent = title
    root.append(heading)

    const lines = document.createElement('span')
    lines.textContent = address.join(', ')
    root.append(lines)

    const links = document.createElement('span')
    links.className = 'gmap-popup-links'

    const directions = document.createElement('a')
    directions.href = directionsUrl(address)
    directions.target = '_blank'
    directions.rel = 'noopener noreferrer'
    directions.textContent = 'Directions'
    links.append(directions)

    if (scheduleId) {
        const schedule = document.createElement('a')
        schedule.href = `#${scheduleId}`
        schedule.textContent = 'Divan schedule'
        links.append(schedule)
    }

    root.append(links)
    return root
}

function pinIcon(L, campus, labelSide) {
    return L.divIcon({
        className: campus ? 'gmap-pin gmap-pin-campus' : 'gmap-pin',
        html: '<span></span>',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        popupAnchor: [0, -12],
        // Leaflet does not mirror this for left-hand labels.
        tooltipAnchor: [labelSide === 'left' ? -12 : 12, 0],
    })
}

// Northeastern plus each featured gurdwara on an OpenStreetMap map.
// Leaflet and its stylesheet load only when the map nears the viewport.
function GurdwaraMap() {
    const containerRef = useRef(null)
    const [status, setStatus] = useState('waiting')

    useEffect(() => {
        const container = containerRef.current
        let map
        let cancelled = false

        async function build() {
            setStatus('loading')

            try {
                const [{ default: L }] = await Promise.all([
                    import('leaflet'),
                    import('leaflet/dist/leaflet.css'),
                ])
                if (cancelled) return

                map = L.map(container, {
                    scrollWheelZoom: false,
                    minZoom: 7,
                    maxZoom: 18,
                })

                L.tileLayer(TILE_URL, {
                    attribution: ATTRIBUTION,
                    maxZoom: 19,
                }).addTo(map)
                map.attributionControl.setPrefix(
                    '<a href="https://leafletjs.com">Leaflet</a>'
                )

                const places = [
                    {
                        title: northeastern.name,
                        label: 'Northeastern',
                        address: northeastern.address,
                        coordinates: northeastern.coordinates,
                        campus: true,
                    },
                    ...gurdwaras.map((gurdwara) => ({
                        title: gurdwara.name,
                        label: gurdwara.location.charAt(0) +
                            gurdwara.location.slice(1).toLowerCase(),
                        address: gurdwara.address,
                        coordinates: gurdwara.coordinates,
                        scheduleId: gurdwara.id,
                        labelSide: gurdwara.mapLabelSide,
                    })),
                ]

                for (const place of places) {
                    L.marker(place.coordinates, {
                        icon: pinIcon(L, place.campus, place.labelSide),
                        title: place.title,
                        riseOnHover: true,
                        zIndexOffset: place.campus ? 1000 : 0,
                    })
                        .bindTooltip(place.label, {
                            permanent: true,
                            direction: place.labelSide || 'right',
                            className: place.campus
                                ? 'gmap-label gmap-label-campus'
                                : 'gmap-label',
                        })
                        .bindPopup(popupContent(place))
                        .addTo(map)
                }

                map.fitBounds(
                    places.map((place) => place.coordinates),
                    // Extra room on the right for the town labels.
                    { paddingTopLeft: [40, 40], paddingBottomRight: [130, 40] }
                )

                setStatus('ready')
            } catch (error) {
                console.error('Could not load the map:', error)
                if (!cancelled) setStatus('error')
            }
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    observer.disconnect()
                    build()
                }
            },
            { rootMargin: '300px' }
        )
        observer.observe(container)

        return () => {
            cancelled = true
            observer.disconnect()
            map?.remove()
        }
    }, [])

    return (
        <figure className="gmap">
            <div className="gmap-frame">
                {/* Leaflet owns this element's children; React leaves it empty. */}
                <div
                    ref={containerRef}
                    className="gmap-canvas"
                    role="region"
                    aria-label="Map of Northeastern University and the gurdwaras below"
                />

                {status !== 'ready' && (
                    <p className="gmap-status">
                        {status === 'error'
                            ? 'The map could not be loaded. Each gurdwara’s address and directions are listed below.'
                            : 'Loading map…'}
                    </p>
                )}
            </div>

            <figcaption>
                <span className="gmap-key gmap-key-campus" aria-hidden="true" />
                Northeastern University
                <span className="gmap-key" aria-hidden="true" />
                Gurdwaras. Select a pin for directions.
            </figcaption>
        </figure>
    )
}

export default GurdwaraMap
