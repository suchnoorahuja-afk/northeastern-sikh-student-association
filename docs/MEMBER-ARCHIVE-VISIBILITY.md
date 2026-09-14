# Member Archive visibility setup

Before deploying this change, have the Supabase administrator run [MEMBER-ARCHIVE-VISIBILITY.sql](MEMBER-ARCHIVE-VISIBILITY.sql) in the project's SQL editor. Replace `REPLACE_WITH_ADMIN_USER_UUID` with an approved officer's UUID from Authentication > Users. Multiple officers can be authorized by adding their quoted UUIDs to the policy's `IN` list. The placeholder deliberately fails if not replaced. Follow the existing security review process before applying the new policy.

This creates one shared setting, initially off, so the archive remains visible. Public visitors can read it; only the explicitly listed officers can update it. Maintain this policy when officers change, including removing outgoing officers. It does not grant archive upload permissions or change existing policies.

In **Admin > Member Archive**, turn **Coming soon** on before uploading. The switch saves immediately. Visitors opening or refreshing the archive see the Coming soon message without member listings, search, or counts. Admin uploads and publishing continue to work. Turn the switch off to show the saved archive again.

This controls page presentation, not database access to member records. Already-open visitor pages update upon refresh or revisiting. If settings cannot be loaded, the public page shows an error instead of fetching members; the admin switch remains disabled and reports the setup/connection issue.

Verify after setup: enable the switch, open the archive signed out, refresh Admin to confirm persistence, upload while hidden, then disable the switch and confirm the archive is visible. Confirm anonymous users and officers not listed in the policy cannot update the setting.
