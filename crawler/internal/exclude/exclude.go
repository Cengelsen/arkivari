// Package exclude matches URLs that should not be queued for archival in Postgres.
// Discovery and crawling are unchanged; pipeline.PersistDiscovery drops matches.
//
// Rules mirror common Internet Archive Save Page Now block-list patterns (tracker
// hosts, WordPress auth surfaces, ad/telemetry paths). IA may still block URLs not
// listed here.
package exclude

import (
	"net/url"
	"strings"
)

// pathSegmentBlocked matches anywhere in the URL path (subdir installs included).
var pathSegmentBlocked = []string{
	"/wp-admin/",
	"/wp-login.php",
	"/xmlrpc.php",
}

// pathFragmentBlocked matches if the lowercased path contains the fragment.
var pathFragmentBlocked = []string{
	"/api/tracking",
	"/gtm.js",
	"generate_204",
}

// hostSuffixBlocked matches tracker and ad hosts often rejected by Save Page Now.
var hostSuffixBlocked = []string{
	"googlesyndication.com",
	"doubleclick.net",
	"googletagmanager.com",
	"google-analytics.com",
	"connect.facebook.net",
	"trib.al",
}

// FromArchiveQueue reports whether raw should not be stored for later IA capture.
func FromArchiveQueue(raw string) bool {
	return reasonFromArchiveQueue(raw) != ""
}

// ReasonFromArchiveQueue returns a short label when excluded, else "".
func ReasonFromArchiveQueue(raw string) string {
	return reasonFromArchiveQueue(raw)
}

func reasonFromArchiveQueue(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return ""
	}
	host := normalizeHost(u.Host)
	if excludedHost(host) {
		return "host"
	}
	path := u.EscapedPath()
	if path == "" {
		path = "/"
	}
	lowerPath := strings.ToLower(path)
	if strings.HasSuffix(lowerPath, "/wp-admin") || lowerPath == "/wp-admin" {
		return "path"
	}
	for _, seg := range pathSegmentBlocked {
		if strings.Contains(lowerPath, seg) {
			return "path"
		}
	}
	for _, frag := range pathFragmentBlocked {
		if strings.Contains(lowerPath, frag) {
			return "path"
		}
	}
	lowerQuery := strings.ToLower(u.RawQuery)
	if strings.Contains(lowerQuery, "generate_204") {
		return "query"
	}
	return ""
}

func normalizeHost(host string) string {
	host = strings.ToLower(host)
	if strings.HasPrefix(host, "www.") {
		host = host[4:]
	}
	host = strings.TrimSuffix(host, ":443")
	host = strings.TrimSuffix(host, ":80")
	return host
}

func excludedHost(host string) bool {
	if host == "archive.org" || host == "web.archive.org" {
		return true
	}
	if strings.HasSuffix(host, ".archive.org") {
		return true
	}
	for _, suffix := range hostSuffixBlocked {
		if host == suffix || strings.HasSuffix(host, "."+suffix) {
			return true
		}
	}
	return false
}

// LinkResultExcluded is true when either the requested or final URL is excluded.
func LinkResultExcluded(urlStr, finalURL string) bool {
	if FromArchiveQueue(urlStr) {
		return true
	}
	if finalURL != "" && finalURL != urlStr && FromArchiveQueue(finalURL) {
		return true
	}
	return false
}