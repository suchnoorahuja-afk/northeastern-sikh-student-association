import { supabase } from './supabase'

export async function getArchiveComingSoon() {
    const { data, error } = await supabase
        .from('member_archive_settings')
        .select('coming_soon')
        .eq('id', 1)
        .single()

    if (error) throw error
    return data.coming_soon
}

export async function setArchiveComingSoon(comingSoon) {
    const { data, error } = await supabase
        .from('member_archive_settings')
        .update({ coming_soon: comingSoon })
        .eq('id', 1)
        .select('coming_soon')
        .single()

    if (error) throw error
    return data.coming_soon
}
