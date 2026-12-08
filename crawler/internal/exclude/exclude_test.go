package exclude

import "testing"

func TestFromArchiveQueue_wordPress(t *testing.T) {
	cases := []struct {
		url    string
		want   bool
	}{
		{"https://hoyre.no/aapne/wp-login.php?action=logout&redirect_to=%2F", true},
		{"https://example.com/wp-admin/", true},
		{"https://example.com/wp-admin/edit.php", true},
		{"https://example.com/xmlrpc.php", true},
		{"https://example.com/aapne/aktuelt/2021/07/", false},
		{"https://example.com/wp-content/uploads/file.pdf", false},
	}
	for _, tc := range cases {
		if got := FromArchiveQueue(tc.url); got != tc.want {
			t.Errorf("FromArchiveQueue(%q) = %v, want %v", tc.url, got, tc.want)
		}
	}
}

func TestFromArchiveQueue_trackers(t *testing.T) {
	if !FromArchiveQueue("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js") {
		t.Fatal("expected googlesyndication host excluded")
	}
	if !FromArchiveQueue("https://static.doubleclick.net/instream/ad_status.js") {
		t.Fatal("expected doubleclick host excluded")
	}
	if !FromArchiveQueue("https://example.com/gtm.js") {
		t.Fatal("expected gtm.js path excluded")
	}
	if !FromArchiveQueue("https://www.patreon.com/api/tracking") {
		t.Fatal("expected api/tracking path excluded")
	}
}

func TestFromArchiveQueue_archiveHosts(t *testing.T) {
	if !FromArchiveQueue("https://web.archive.org/web/2020/https://example.com/") {
		t.Fatal("expected web.archive.org excluded")
	}
	if FromArchiveQueue("https://example.com/about") {
		t.Fatal("did not expect normal page excluded")
	}
}

func TestLinkResultExcluded_finalURL(t *testing.T) {
	if !LinkResultExcluded("https://example.com/login", "https://example.com/wp-login.php") {
		t.Fatal("expected exclusion via redirect final URL")
	}
}