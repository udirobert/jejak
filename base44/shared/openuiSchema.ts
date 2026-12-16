export const FIELD_BRIEF_JSON_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "FieldBrief": {
      "$ref": "#/$defs/FieldBrief"
    },
    "ScanHero": {
      "$ref": "#/$defs/ScanHero"
    },
    "RouteStrip": {
      "$ref": "#/$defs/RouteStrip"
    },
    "MoneyReceipt": {
      "$ref": "#/$defs/MoneyReceipt"
    },
    "GuessChallenge": {
      "$ref": "#/$defs/GuessChallenge"
    },
    "EvidenceLedger": {
      "$ref": "#/$defs/EvidenceLedger"
    },
    "HandoffCard": {
      "$ref": "#/$defs/HandoffCard"
    }
  },
  "required": [
    "FieldBrief",
    "ScanHero",
    "RouteStrip",
    "MoneyReceipt",
    "GuessChallenge",
    "EvidenceLedger",
    "HandoffCard"
  ],
  "additionalProperties": false,
  "$defs": {
    "FieldBrief": {
      "type": "object",
      "properties": {
        "hero": {
          "$ref": "#/$defs/ScanHero"
        },
        "route": {
          "$ref": "#/$defs/RouteStrip"
        },
        "money": {
          "$ref": "#/$defs/MoneyReceipt"
        },
        "challenge": {
          "$ref": "#/$defs/GuessChallenge"
        },
        "evidence": {
          "$ref": "#/$defs/EvidenceLedger"
        },
        "handoff": {
          "$ref": "#/$defs/HandoffCard"
        },
        "emphasis": {
          "type": "string",
          "enum": [
            "money",
            "route",
            "guess",
            "evidence"
          ]
        }
      },
      "required": [
        "hero",
        "route",
        "money",
        "challenge",
        "evidence",
        "handoff",
        "emphasis"
      ],
      "additionalProperties": false,
      "id": "FieldBrief",
      "description": "Root component for the Jejak field brief. Composes the scan verdict, route, receipt, guess challenge, evidence ledger and handoff into one generated shopping interface."
    },
    "ScanHero": {
      "type": "object",
      "properties": {
        "productName": {
          "type": "string",
          "minLength": 3,
          "maxLength": 48
        },
        "category": {
          "type": "string",
          "minLength": 2,
          "maxLength": 32
        },
        "priceLabel": {
          "type": "string",
          "minLength": 2,
          "maxLength": 24
        },
        "confidenceLabel": {
          "type": "string",
          "minLength": 4,
          "maxLength": 28
        },
        "coreQuestion": {
          "type": "string",
          "minLength": 10,
          "maxLength": 90
        },
        "verdict": {
          "type": "string",
          "minLength": 10,
          "maxLength": 150
        }
      },
      "required": [
        "productName",
        "category",
        "priceLabel",
        "confidenceLabel",
        "coreQuestion",
        "verdict"
      ],
      "additionalProperties": false,
      "id": "ScanHero",
      "description": "The opening verdict panel for one scanned object. Names the object, confidence and the question the brief answers."
    },
    "RouteStrip": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "minLength": 4,
          "maxLength": 40
        },
        "stages": {
          "minItems": 2,
          "maxItems": 5,
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "kind": {
                "type": "string",
                "enum": [
                  "materials",
                  "processing",
                  "assembly",
                  "port",
                  "brand",
                  "retail"
                ]
              },
              "label": {
                "type": "string",
                "minLength": 2,
                "maxLength": 40
              },
              "country": {
                "type": "string",
                "minLength": 2,
                "maxLength": 40
              },
              "code": {
                "type": "string",
                "minLength": 0,
                "maxLength": 2
              },
              "basis": {
                "type": "string",
                "enum": [
                  "confirmed",
                  "strongly_inferred",
                  "inferred"
                ]
              },
              "confidence": {
                "type": "string",
                "enum": [
                  "high",
                  "medium",
                  "low"
                ]
              }
            },
            "required": [
              "kind",
              "label",
              "country",
              "code",
              "basis",
              "confidence"
            ],
            "additionalProperties": false
          }
        },
        "caveat": {
          "type": "string",
          "minLength": 10,
          "maxLength": 140
        }
      },
      "required": [
        "title",
        "stages",
        "caveat"
      ],
      "additionalProperties": false,
      "id": "RouteStrip",
      "description": "A compact evidence map of the object's journey. Every stage must be copied from the supplied normalized route."
    },
    "MoneyReceipt": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "minLength": 4,
          "maxLength": 40
        },
        "lines": {
          "minItems": 3,
          "maxItems": 5,
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "key": {
                "type": "string",
                "enum": [
                  "materials",
                  "labour",
                  "freight",
                  "brand",
                  "retail"
                ]
              },
              "label": {
                "type": "string",
                "minLength": 2,
                "maxLength": 28
              },
              "pct": {
                "type": "number",
                "minimum": 0,
                "maximum": 100
              },
              "note": {
                "type": "string",
                "minLength": 4,
                "maxLength": 90
              },
              "confidence": {
                "type": "string",
                "enum": [
                  "high",
                  "medium",
                  "low"
                ]
              }
            },
            "required": [
              "key",
              "label",
              "pct",
              "note",
              "confidence"
            ],
            "additionalProperties": false
          }
        },
        "labourLine": {
          "type": "string",
          "minLength": 5,
          "maxLength": 90
        },
        "receiptNote": {
          "type": "string",
          "minLength": 10,
          "maxLength": 140
        }
      },
      "required": [
        "title",
        "lines",
        "labourLine",
        "receiptNote"
      ],
      "additionalProperties": false,
      "id": "MoneyReceipt",
      "description": "The torn receipt for where the object's price went. Percentages must match the supplied midpoint split exactly."
    },
    "GuessChallenge": {
      "type": "object",
      "properties": {
        "prompt": {
          "type": "string",
          "minLength": 8,
          "maxLength": 90
        },
        "initialPct": {
          "type": "number",
          "minimum": 0,
          "maximum": 60
        },
        "actualPct": {
          "type": "number",
          "minimum": 0,
          "maximum": 100
        },
        "lockLabel": {
          "type": "string",
          "minLength": 2,
          "maxLength": 28
        },
        "revealLabel": {
          "type": "string",
          "minLength": 20,
          "maxLength": 90
        },
        "lock": {
          "$ref": "#/$defs/ActionExpression"
        }
      },
      "required": [
        "prompt",
        "initialPct",
        "actualPct",
        "lockLabel",
        "revealLabel",
        "lock"
      ],
      "additionalProperties": false,
      "id": "GuessChallenge",
      "description": "Interactive before/after challenge. The shopper guesses labour's share, locks it with the custom action, then sees the estimate."
    },
    "ActionExpression": {
      "anyOf": [
        {
          "type": "object",
          "properties": {
            "type": {
              "type": "string",
              "const": "open_url"
            },
            "url": {
              "type": "string"
            }
          },
          "required": [
            "type",
            "url"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "type": {
              "type": "string",
              "const": "continue_conversation"
            },
            "context": {
              "type": "string"
            }
          },
          "required": [
            "type"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "type": {
              "type": "string"
            },
            "params": {
              "type": "object",
              "propertyNames": {
                "type": "string"
              },
              "additionalProperties": {}
            }
          },
          "required": [
            "type"
          ],
          "additionalProperties": false
        }
      ],
      "id": "ActionExpression"
    },
    "EvidenceLedger": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "minLength": 4,
          "maxLength": 40
        },
        "notes": {
          "minItems": 2,
          "maxItems": 5,
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "tone": {
                "type": "string",
                "enum": [
                  "fact",
                  "estimate",
                  "limit"
                ]
              },
              "label": {
                "type": "string",
                "minLength": 2,
                "maxLength": 28
              },
              "detail": {
                "type": "string",
                "minLength": 8,
                "maxLength": 130
              }
            },
            "required": [
              "tone",
              "label",
              "detail"
            ],
            "additionalProperties": false
          }
        },
        "honestyLine": {
          "type": "string",
          "minLength": 10,
          "maxLength": 140
        }
      },
      "required": [
        "title",
        "notes",
        "honestyLine"
      ],
      "additionalProperties": false,
      "id": "EvidenceLedger",
      "description": "A compact ledger separating what is supplied fact, what is estimated, and what cannot be known from the scan."
    },
    "HandoffCard": {
      "type": "object",
      "properties": {
        "title": {
          "type": "string",
          "minLength": 4,
          "maxLength": 48
        },
        "body": {
          "type": "string",
          "minLength": 10,
          "maxLength": 150
        },
        "primaryLabel": {
          "type": "string",
          "minLength": 2,
          "maxLength": 32
        },
        "primary": {
          "$ref": "#/$defs/ActionExpression"
        },
        "secondaryLabel": {
          "type": "string",
          "minLength": 2,
          "maxLength": 32
        },
        "secondary": {
          "$ref": "#/$defs/ActionExpression"
        }
      },
      "required": [
        "title",
        "body",
        "primaryLabel",
        "primary"
      ],
      "additionalProperties": false,
      "id": "HandoffCard",
      "description": "The next useful action, usually a built-in OpenURL handoff into the real Jejak comparison surface."
    }
  },
  "actions": {
    "LockGuess": {
      "description": "Lock the shopper's labour-share guess and reveal the estimate. The renderer sends the slider value in form state.",
      "params": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      }
    }
  }
} as const;
