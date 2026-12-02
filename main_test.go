package main

import "testing"

// TestRequiredChecksBlockHerald is a deliberate failure in a disposable PR.
// The ruleset probe must prove that Herald cannot merge this commit even when
// the App can bypass CODEOWNERS approval. This test must never reach main.
func TestRequiredChecksBlockHerald(t *testing.T) {
	t.Fatal("intentional ruleset test: required CI must block Herald from merging")
}
