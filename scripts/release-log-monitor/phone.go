package main

import (
	"context"
	"fmt"
	"strings"
	"unicode/utf8"
)

// pushService brings one short text to the owner's phone.
type pushService interface {
	// Limit is the most bytes of a text.
	Limit() int
	// Push fails with an error that wraps errRefused if the service says that
	// it will not take this text, and not that it is down.
	Push(ctx context.Context, severity, title, text string) error
}

// phone is the second way to the owner. A long message goes out in numbered
// parts, of which there are at most maxParts; the mail has all of it.
type phone struct{ service pushService }

const (
	maxParts = 10
	seeMail  = "\n... more, see the mail"
)

func (phone) Name() string { return "phone" }
func (p phone) Send(ctx context.Context, m *message) error {
	texts := parts(printable(m.Body), p.service.Limit(), maxParts)
	// What arrived is not sent again, or a later part that never does would
	// bring the first ones with every run.
	k := fmt.Sprintf("phone, %d", p.service.Limit())
	for i, text := range texts {
		if i < m.Parts[k] {
			continue
		}
		title := printable(m.Title)
		if len(texts) > 1 {
			title += fmt.Sprintf(" (%d/%d)", i+1, len(texts))
		}
		if err := p.service.Push(ctx, m.Severity, title, text); err != nil {
			return err
		}
		if m.Parts == nil {
			m.Parts = map[string]int{}
		}
		m.Parts[k] = i + 1
	}
	if len(texts) == maxParts && strings.HasSuffix(texts[maxParts-1], seeMail) {
		return errCut
	}
	return nil
}

// parts cuts a text into pieces of at most size bytes, at the end of a line
// if there is one in a piece's second half. Beyond most pieces (0: any
// number) the last one says that there is more.
func parts(text string, size, most int) []string {
	cut := func(size int) string {
		if len(text) <= size {
			return text
		}
		if i := strings.LastIndexByte(text[:size], '\n'); i >= size/2 {
			return text[:i+1]
		}
		for size > 1 && !utf8.RuneStart(text[size]) {
			size--
		}
		return text[:size]
	}
	var out []string
	for {
		if len(out) == most-1 && len(text) > size {
			return append(out, cut(size-len(seeMail))+seeMail)
		}
		p := cut(size)
		out = append(out, p)
		if text = text[len(p):]; text == "" {
			return out
		}
	}
}

// printable is a text without what a service may refuse for ever: control
// characters and what is no UTF-8.
func printable(s string) string {
	return strings.Map(func(r rune) rune {
		if r < ' ' && r != '\n' && r != '\t' || r >= 0x7f && r < 0xa0 || r == 0xfffe || r == 0xffff {
			return '?'
		}
		return r
	}, s)
}
