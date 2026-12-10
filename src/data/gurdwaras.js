// coordinates: [latitude, longitude] for the map on the Gurdwaras page.

export function directionsUrl(address) {
  const destination = address.join(', ')
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

export const northeastern = {
  name: 'Northeastern University',
  address: ['360 Huntington Ave', 'Boston, MA 02115'],
  coordinates: [42.34022, -71.08892],
}

export const gurdwaras = [
  {
    id: 'everett',
    location: 'EVERETT',
    name: 'Gurdwara Sikh Sangat Boston',
    address: ['10 Thorndike St', 'Everett, MA 02149'],
    coordinates: [42.39658, -71.06424],
    website: 'https://www.bostonsikhsangat.com/',
    divans: [
      {
        day: 'Friday',
        programs: [
          ['6 PM', 'Rehraas Sahib'],
          ['6:45 PM', 'Youth Kirtan'],
          ['7:30 PM', 'Ragi Jatha'],
          ['8:30 PM', 'Anand Sahib & Langar'],
        ],
      },
      {
        day: 'Sunday',
        programs: [
          ['8 AM', 'Asa Di Vaar'],
          ['9:30 AM', 'Sukhmani Sahib'],
          ['11 AM', 'Kirtan – Youth and Sangat'],
          ['12 PM', 'Kirtan – Visiting Raagi'],
          ['1:30 PM', 'Anand Sahib and Langar'],
        ],
      },
    ],
  },
  {
    id: 'westborough',
    location: 'WESTBOROUGH',
    name: 'Gurdwara Sahib, Westborough',
    organization: 'New England Sikh Study Circle (NESSC)',
    address: ['168 Flanders Rd', 'Westborough, MA 01581'],
    coordinates: [42.27765, -71.55952],
    website: 'https://nessc.org/',
    divans: [
      {
        day: 'Friday',
        programs: [
          ['6:30 PM', 'Rehraas Sahib'],
          ['7 PM', 'Sangat Kirtan'],
          ['8 PM', 'Kirtan'],
          ['8:30 PM', 'Ardas & Hukamnama'],
        ],
      },
      {
        day: 'Sunday',
        programs: [
          ['8:30 AM', 'Asa Di Vaar'],
          ['10 AM', 'Ardas & Hukamnama'],
          ['11:15 AM', 'Katha'],
          ['12 PM', 'Kirtan'],
          ['12:40 PM', 'Ardas & Hukamnama'],
        ],
      },
    ],
  },
  {
    id: 'medford',
    location: 'MEDFORD',
    name: 'Gurdwara Guru Nanak Darbar',
    address: ['226 Mystic Ave', 'Medford, MA 02155'],
    coordinates: [42.40751, -71.10275],
    mapLabelSide: 'left', // Everett is just east; keep the labels apart
    website: 'https://www.gurunanakdarbar.net/',
    divans: [
      {
        day: 'Saturday',
        programs: [
          ['4 PM', 'Kirtan & Gurbani Classes'],
          ['7 PM', 'Classes End'],
        ],
      },
      {
        day: 'Sunday',
        programs: [
          ['8 AM', 'Nitnem'],
          ['9 AM', 'Sukhmani Sahib'],
          ['11 AM', 'Youth Kirtan'],
          ['12 PM', 'Gurbani Lecture'],
          ['1 PM', 'Langar'],
        ],
      },
    ],
  },
]
