import PageLink from '../components/PageLink'

const PILLARS = [
    {
        name: 'Sikhi',
        gurmukhi: 'ਸਿੱਖੀ',
        text: 'Learning Sikh history, philosophy, traditions, and contemporary issues through discussion, reflection, kirtan, and visits to the Gurdwara.',
    },
    {
        name: 'Seva',
        gurmukhi: 'ਸੇਵਾ',
        text: 'Putting the Sikh principle of selfless service into practice through volunteering across Northeastern and the greater Boston community.',
    },
    {
        name: 'Sangat',
        gurmukhi: 'ਸੰਗਤ',
        text: 'A community where students form friendships, support one another, celebrate together, and stay connected throughout their time at Northeastern.',
    },
]

const ACTIVITIES = [
    {
        title: 'Kirtan and Gurpurabs',
        text: 'Kirtan, reflection, Gurpurab celebrations, and other programs centred on Sikh tradition.',
    },
    {
        title: 'Gurdwara visits',
        text: 'Trips to local Gurdwaras to meet the wider Sikh community in the Boston area.',
    },
    {
        title: 'Seva',
        text: 'Volunteering and service projects that put Sikh values into action.',
    },
    {
        title: 'Interfaith dialogue',
        text: 'Joint events and conversations with other faith and cultural groups at Northeastern.',
    },
    {
        title: 'Social events',
        text: 'Dinners, outings, and casual get-togethers.',
    },
    {
        title: 'Sikh awareness',
        text: 'Helping the Northeastern community understand Sikh identity, history, traditions, and current issues.',
    },
]

function About() {
    return (
        <main className="inner-page">
            <section className="page-hero">
                <h1>About SSAN</h1>
                <p>
                    The Northeastern Sikh Student Association brings students together
                    through Sikhi, service, community, and cultural engagement.
                </p>
            </section>

            <section className="about-section">
                <div className="about-split">
                    <h2>A place for Sikhi and community at Northeastern</h2>

                    <div className="about-prose">
                        <p>
                            SSAN works to create a welcoming community for Sikh students while
                            giving the broader Northeastern community opportunities to learn
                            about Sikh history, values, traditions, and identity.
                        </p>

                        <p>
                            Through religious, cultural, service, social, and interfaith
                            programming, we aim to strengthen connections between students
                            while contributing to the wider Northeastern and Boston
                            communities.
                        </p>

                        <p>
                            Our events are open to everyone, regardless of background or
                            familiarity with Sikhi.
                        </p>
                    </div>
                </div>

                <ol className="about-pillars">
                    {PILLARS.map((pillar) => (
                        <li key={pillar.name}>
                            <h3>
                                {pillar.name}
                                <span lang="pa">{pillar.gurmukhi}</span>
                            </h3>
                            <p>{pillar.text}</p>
                        </li>
                    ))}
                </ol>

                <div className="about-activities">
                    <h2>What we do</h2>

                    <dl>
                        {ACTIVITIES.map((activity) => (
                            <div key={activity.title}>
                                <dt>{activity.title}</dt>
                                <dd>{activity.text}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section className="about-welcome">
                <img src="/ssan-logo.png" alt="" width="132" height="132" />

                <div>
                    <h2>You do not have to be Sikh to join us.</h2>
                    <p>
                        Whether you grew up around Sikhi, are reconnecting with your
                        faith, or simply want to learn more, SSAN welcomes you to our
                        community and our events.
                    </p>
                    <PageLink page="applications" to="/applications">
                        Ways to get involved →
                    </PageLink>
                </div>
            </section>
        </main>
    )
}

export default About
