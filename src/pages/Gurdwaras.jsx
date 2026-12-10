import { gurdwaras } from '../data/gurdwaras'
import { safeExternalUrl } from '../lib/externalUrls'
import './Gurdwaras.css'

function directionsUrl(address) {
  const destination = address.join(', ')
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

function Gurdwaras() {
  return (
    <main className="inner-page gurdwaras-page">
      <section className="page-hero gurdwaras-hero">
        <p className="section-eyebrow">GREATER BOSTON</p>
        <h1>Gurdwaras</h1>
        <p>Explore Sikh gurdwaras serving the Greater Boston community. Find main weekly divan schedules, locations, and directions.</p>
      </section>

      <div className="gurdwaras-content">
        {gurdwaras.map((gurdwara) => (
          <section className="gurdwara" key={gurdwara.id} aria-labelledby={`${gurdwara.id}-name`}>
            <div className="gurdwara-details">
              <p className="section-eyebrow gurdwara-location">{gurdwara.location}</p>
              <h2 id={`${gurdwara.id}-name`}>{gurdwara.name}</h2>
              {gurdwara.organization && <p className="gurdwara-organization">{gurdwara.organization}</p>}
              <address>{gurdwara.address.map((line) => <span key={line}>{line}</span>)}</address>
              <div className="gurdwara-actions">
                <a className="button button-blue" href={directionsUrl(gurdwara.address)} target="_blank" rel="noopener noreferrer">Get Directions</a>
                <a className="button button-outline" href={safeExternalUrl(gurdwara.website)} target="_blank" rel="noopener noreferrer">Official Website</a>
              </div>
            </div>

            <div className="gurdwara-schedule">
              <h3>Main Weekly Divans</h3>
              {gurdwara.divans.map((divan) => (
                <div className="gurdwara-day" key={divan.day}>
                  <h4>{divan.day}</h4>
                  {divan.programs.length === 1 && !divan.programs[0][1] ? (
                    <p className="gurdwara-time-window">{divan.programs[0][0]}</p>
                  ) : (
                    <dl>
                      {divan.programs.map(([time, program]) => (
                        <div className="gurdwara-program" key={`${time}-${program}`}>
                          <dt>{time}</dt>
                          <dd>{program}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        <p className="gurdwaras-note">Schedules shown highlight regular main divans. Programs may change for Gurpurabs, special diwans, and other occasions. Check the gurdwara's official website for the latest information.</p>
      </div>
    </main>
  )
}

export default Gurdwaras
