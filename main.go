package main

import (
	"fmt"

	jose "github.com/go-jose/go-jose/v4"
)

func main() {
	// This disposable fixture imports a vulnerable dependency so Nancy scans it.
	// It does not process attacker-controlled tokens or exercise the vulnerability.
	fmt.Println(jose.RS256)
}
