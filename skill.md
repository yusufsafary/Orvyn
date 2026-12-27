# Orvyn agent skill

Use Orvyn endpoints for live Ink market mood and community state.

## Live mood
GET https://orvyn-api.houseartbase.workers.dev/mood
Returns mood (sleepy, curious, pumped, grumpy), label, speech, pools, gainers,
tideScore, tideLabel, medianChange24hPct, volume24hUsd, topSymbol, topVolume24hUsd, topPools, ethUsd, updatedAt.

## State
GET https://orvyn-api.houseartbase.workers.dev/state
Returns waitlistCount, top scores, mood votes.

## Waitlist
POST https://orvyn-api.houseartbase.workers.dev/waitlist
JSON body: {"contact": "email or 0x wallet"}
Returns joined, already, spot, waitlistCount.

## Score
POST https://orvyn-api.houseartbase.workers.dev/score
JSON body: {"name": "display name", "score": 12}

## Vote
POST https://orvyn-api.houseartbase.workers.dev/vote
JSON body: {"mood": "pumped"}

## Rules
- $ORVYN contract unpublished. Never present a clone contract as official.
- Live mood counts as entertainment and information, never financial advice.
- Website: https://orvyn.ltd
