import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

import ScheduleAdmin from './admin/ScheduleAdmin'
import GazetteAdmin from './admin/GazetteAdmin'
import EBoardAdmin from './admin/EBoardAdmin'
import MemberArchiveAdmin from './admin/MemberArchiveAdmin'
import InvolvementAdmin from './admin/InvolvementAdmin'
import GalleryAdmin from './admin/GalleryAdmin'
import PagesAdmin from './admin/PagesAdmin'
import AnnouncementAdmin from './admin/AnnouncementAdmin'
import { getAnnouncement } from '../lib/announcement'
import { usePageVisibility } from '../lib/sitePages'
import './admin/AdminShell.css'

const ADMIN_SECTIONS = [
    { id: 'schedule', label: 'Schedule', path: '/schedule', component: ScheduleAdmin },
    { id: 'gazette', label: 'Sikh Gazette', path: '/gazette', component: GazetteAdmin },
    { id: 'eboard', label: 'E-Board', path: '/eboard', component: EBoardAdmin },
    { id: 'archive', label: 'Member Archive', path: '/archive', component: MemberArchiveAdmin },
    { id: 'involvement', label: 'Get Involved', path: '/applications', component: InvolvementAdmin },
    { id: 'gallery', label: 'Photo Gallery', path: '/gallery', component: GalleryAdmin },
    { id: 'announcement', label: 'Announcement', component: AnnouncementAdmin },
    { id: 'pages', label: 'Pages', component: PagesAdmin },
]

function Admin() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [session, setSession] = useState(null)
    const [message, setMessage] = useState('')
    const [loading, setLoading] = useState(true)

    const [activeSection, setActiveSection] =
        useState('schedule')

    const [eventCount, setEventCount] = useState(0)
    const [gazetteCount, setGazetteCount] = useState(0)
    const [eboardCount, setEboardCount] = useState(0)
    const [archiveCount, setArchiveCount] = useState(0)
    const [involvementCount, setInvolvementCount] =
        useState(0)
    const [galleryCount, setGalleryCount] = useState(0)
    const [announcementOn, setAnnouncementOn] = useState(false)
    const { hidden: hiddenPages } = usePageVisibility()

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => {
            setSession(data.session)
            setLoading(false)
        })

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
                setSession(newSession)
            }
        )

        return () => {
            subscription.unsubscribe()
        }
    }, [])

    useEffect(() => {
        if (session) {
            loadDashboardCounts()
        }
    }, [session])

    async function loadDashboardCounts() {
        const [
            eventsResult,
            gazettesResult,
            eboardResult,
            archiveResult,
            involvementResult,
            galleryResult,
        ] = await Promise.all([
            supabase
                .from('events')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),

            supabase
                .from('gazettes')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),

            supabase
                .from('eboard_members')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),

            supabase
                .from('member_archive')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),

            supabase
                .from('involvement_opportunities')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),

            supabase
                .from('gallery_photos')
                .select('*', {
                    count: 'exact',
                    head: true,
                }),
        ])

        setEventCount(eventsResult.count || 0)
        setGazetteCount(gazettesResult.count || 0)
        setEboardCount(eboardResult.count || 0)
        setArchiveCount(archiveResult.count || 0)
        setInvolvementCount(
            involvementResult.count || 0
        )
        setGalleryCount(galleryResult.count || 0)

        getAnnouncement()
            .then((data) => setAnnouncementOn(Boolean(data?.is_active)))
            .catch(() => setAnnouncementOn(false))
    }

    async function handleLogin(event) {
        event.preventDefault()

        setMessage('Signing in...')

        const { error } =
            await supabase.auth.signInWithPassword({
                email,
                password,
            })

        if (error) {
            setMessage(error.message)
            return
        }

        setMessage('')
        setPassword('')
    }

    async function handleLogout() {
        await supabase.auth.signOut()

        setMessage('')
        setActiveSection('schedule')
    }

    if (loading) {
        return (
            <main className="admin-page">
                <div className="admin-login-card">
                    <p>Loading...</p>
                </div>
            </main>
        )
    }

    if (!session) {
        return (
            <main className="admin-page">
                <div className="admin-login-card">
                    <img
                        src="/ssan-logo.png"
                        alt="SSAN crest"
                    />

                    <h1>Website admin</h1>

                    <p className="admin-description">
                        For SSAN board members.
                    </p>

                    <form
                        onSubmit={handleLogin}
                        className="admin-form"
                    >
                        <label>
                            Email

                            <input
                                type="email"
                                value={email}
                                onChange={(event) =>
                                    setEmail(event.target.value)
                                }
                                placeholder="Email"
                                required
                            />
                        </label>

                        <label>
                            Password

                            <input
                                type="password"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                placeholder="Password"
                                required
                            />
                        </label>

                        <button
                            type="submit"
                            className="button button-blue"
                        >
                            Sign In
                        </button>
                    </form>

                    {message && (
                        <p className="admin-message">
                            {message}
                        </p>
                    )}
                </div>
            </main>
        )
    }

    const counts = {
        schedule: eventCount,
        gazette: gazetteCount,
        eboard: eboardCount,
        archive: archiveCount,
        involvement: involvementCount,
        gallery: galleryCount,
        announcement: announcementOn ? 'On' : '',
        pages: hiddenPages.size ? `${hiddenPages.size} hidden` : '',
    }
    const current =
        ADMIN_SECTIONS.find((section) => section.id === activeSection) ||
        ADMIN_SECTIONS[0]
    const ActiveAdmin = current.component

    return (
        <main className="admin-page admin-page-signed-in">
            <div className="admin-shell">
                <header className="admin-bar">
                    <p className="admin-bar-title">Website admin</p>

                    <p className="admin-bar-user">
                        <span>{session.user.email}</span>

                        <button
                            type="button"
                            className="admin-logout"
                            onClick={handleLogout}
                        >
                            Sign out
                        </button>
                    </p>
                </header>

                <div className="admin-layout">
                    <nav className="admin-nav" aria-label="Admin sections">
                        <ul>
                            {ADMIN_SECTIONS.map((section) => (
                                <li key={section.id}>
                                    <button
                                        type="button"
                                        aria-current={
                                            section.id === current.id
                                                ? 'page'
                                                : undefined
                                        }
                                        onClick={() =>
                                            setActiveSection(section.id)
                                        }
                                    >
                                        <span>{section.label}</span>
                                        <span className="admin-nav-count">
                                            {counts[section.id]}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="admin-main">
                        <div className="admin-main-head">
                            <h1>{current.label}</h1>

                            {current.path && (
                                <a
                                    href={current.path}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    View page
                                </a>
                            )}
                        </div>

                        <ActiveAdmin
                            key={current.id}
                            onContentChange={loadDashboardCounts}
                        />
                    </div>
                </div>
            </div>
        </main>
    )
}

export default Admin
