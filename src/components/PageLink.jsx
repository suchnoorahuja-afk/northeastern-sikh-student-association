import { Link } from 'react-router-dom'

import { usePageVisible } from '../lib/sitePages'

// A link to one of the hideable pages. While that page is hidden it renders
// nothing, or with `inline` just its text, so no link leads to a hidden page.
function PageLink({ page, inline = false, children, ...props }) {
  const visible = usePageVisible(page)

  if (!visible) return inline ? children : null
  return <Link {...props}>{children}</Link>
}

export default PageLink
