import { AssistantToolDefinition } from "./LanguageModel.js";


const noParameters = { type: "object", properties: {}, additionalProperties: false } as const;

const accessibilityProfiles = [
  "wheelchair",
  "reduced_mobility",
  "visual_impairment",
  "hearing_impairment",
  "cognitive_disability",
] as const;

export const assistantScreens = [
  "explore",
  "plan_route",
  "route_overview",
  "route_directions",
  "route_map",
  "places",
  "community",
  "profile",
  "accessibility_needs",
  "sign_in",
  "sign_up",
  "privacy",
] as const;

export const assistantTools: readonly AssistantToolDefinition[] = [
  {
    name: "get_app_state",
    description:
      "Returns the current screen, origin, destination, chosen needs, planned route summary and navigation guidance: remaining distance, whether the person is on the route, the next instruction and the direction of the route in plain words.",
    parameters: noParameters,
  },
  {
    name: "open_screen",
    description: "Opens a screen of the app.",
    parameters: {
      type: "object",
      properties: { screen: { type: "string", enum: assistantScreens } },
      required: ["screen"],
      additionalProperties: false,
    },
  },
  {
    name: "search_places",
    description:
      "Searches places by name or address in the Canary Islands, nearest to the person first. Returns up to three results with distance and an id to use in set_route_point or get_place_details.",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Name or address, e.g. 'Playa de Las Canteras'." } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "set_route_point",
    description:
      "Sets the origin or the destination of the route, either from a place id returned by another tool or from the person's current location.",
    parameters: {
      type: "object",
      properties: {
        point: { type: "string", enum: ["origin", "destination"] },
        place_id: { type: "string", description: "Id from search_places or find_nearby_places." },
        use_current_location: { type: "boolean" },
      },
      required: ["point"],
      additionalProperties: false,
    },
  },
  {
    name: "set_accessibility_needs",
    description:
      "Saves the person's accessibility needs on this device. Several can be combined; the route uses the most restrictive combination.",
    parameters: {
      type: "object",
      properties: {
        profiles: { type: "array", items: { type: "string", enum: accessibilityProfiles }, minItems: 1 },
      },
      required: ["profiles"],
      additionalProperties: false,
    },
  },
  {
    name: "plan_route",
    description:
      "Calculates the accessible walking route between the current origin (the person's location when none is set) and destination. Pass `profiles` whenever the person has mentioned how they get around in this conversation. Returns distance, duration and warnings, or what is missing.",
    parameters: {
      type: "object",
      properties: {
        profiles: { type: "array", items: { type: "string", enum: accessibilityProfiles } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_route_directions",
    description: "Returns the turn-by-turn steps (turns, crossings, steps) and warnings of the planned route as text.",
    parameters: noParameters,
  },
  {
    name: "start_navigation",
    description: "Starts following the planned route with live location. The app announces progress and arrival by itself.",
    parameters: noParameters,
  },
  {
    name: "stop_navigation",
    description: "Stops active navigation or closes the arrival summary.",
    parameters: noParameters,
  },
  {
    name: "find_nearby_places",
    description:
      "Lists up to three places near the person's current location, nearest first, with distance, wheelchair accessibility and opening status. Use `name` for a brand or a specific place ('Spar', 'farmacia Triana'). searchedNear says which point was used.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Optional brand or name to look for among nearby places." },
        category: {
          type: "string",
          enum: ["food", "health", "shopping", "culture", "leisure", "services", "lodging", "toilets"],
        },
        wheelchair_accessible_only: {
          type: "boolean",
          description: "Only when the person asks for accessible places. Most places have no data, so the nearest are returned anyway with a note.",
        },
        open_now_only: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "where_am_i",
    description:
      "Returns the street, number and neighbourhood where the person is right now. Use it for '¿dónde estoy?' or to describe their surroundings.",
    parameters: noParameters,
  },
  {
    name: "search_web",
    description:
      "Searches the internet for current or general information the app does not have: opening hours, events, weather, public transport, news, prices or facts about a place or topic. Write the query in Spanish with the town when it matters. Not for routes or for listing nearby places.",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Full question, e.g. '¿A qué hora cierra el Spar de la calle Pi y Margall en Las Palmas?'" } },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_place_details",
    description: "Returns accessibility, opening hours, contact and community rating of a place.",
    parameters: {
      type: "object",
      properties: { place_id: { type: "string" } },
      required: ["place_id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_nearby_obstacles",
    description: "Lists community-reported obstacles (works, blocked pavements, broken ramps) near the person.",
    parameters: noParameters,
  },
  {
    name: "vote_obstacle",
    description:
      "Votes on an obstacle as signed-in user. Ask for confirmation first. confirm_present: it is still there; confirm_resolved: it is gone; reject_inaccurate: the report is wrong.",
    parameters: {
      type: "object",
      properties: {
        obstacle_id: { type: "string" },
        vote: { type: "string", enum: ["confirm_present", "confirm_resolved", "reject_inaccurate"] },
      },
      required: ["obstacle_id", "vote"],
      additionalProperties: false,
    },
  },
  {
    name: "set_display_preferences",
    description: "Changes text size or contrast of the interface on this device.",
    parameters: {
      type: "object",
      properties: {
        text_size: { type: "string", enum: ["standard", "large", "extra-large"] },
        contrast: { type: "string", enum: ["standard", "high"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "set_input_mode",
    description:
      "Changes how the person talks to you: live (continuous conversation with the microphone open), " +
      "dictation (one spoken question per tap, answered aloud) or text (they write and you answer in writing). " +
      "Use it when they ask to write instead of talking, to stop the open microphone without leaving, or to talk " +
      "live again. It applies after your reply, so confirm it in one short sentence.",
    parameters: {
      type: "object",
      properties: { mode: { type: "string", enum: ["live", "dictation", "text"] } },
      required: ["mode"],
      additionalProperties: false,
    },
  },
  {
    name: "end_conversation",
    description: "Ends the voice conversation when the person says goodbye or asks to stop listening.",
    parameters: noParameters,
  },
];
