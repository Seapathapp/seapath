import type { OralChain, OralChainStep, OralMockPressure } from "../types/study";

type StepInput = Omit<OralChainStep, "syllabusTag" | "difficulty">;
interface ChainInput extends Omit<OralChain, "steps"> { steps: StepInput[] }

function buildChains(inputs: ChainInput[]): OralChain[] {
  return inputs.map((chain) => ({
    ...chain,
    steps: chain.steps.map((step) => ({
      syllabusTag: chain.syllabusTag,
      difficulty: (step.isOptional ? "advanced" : "standard") as OralChain["steps"][0]["difficulty"],
      ...step,
    })),
  }));
}

// Canonical exam order:
// 1 Joining & Watch Handover
// 2 Passage Planning
// 3 Tides, ECDIS & GPS Failure
// 4 Departure Deck Duties
// 5 Navigation Lights
// 6 Radar, SART & EPIRB
// 7 Restricted Visibility & Rule 19
// ── always last ──────────────
// 8 Collision Risk & COLREGs   (navigational situations)
// 9 Radar Plotting              (radar technique)
// 10 IALA Buoyage               (buoyage)

const rawChains: ChainInput[] = [

  // ─── CHAIN 1: JOINING & WATCH HANDOVER ───────────────────────────────────
  {
    id: "chain-joining-handover",
    sortOrder: 1,
    title: "Joining & Watch Handover",
    scenario: "You have just joined a 45-metre yacht as OOW. The vessel is offshore, making passage in good visibility. The current OOW is about to hand over the watch to you.",
    world: "navigation",
    syllabusTag: "Watchkeeping & Handover",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 12,
    tags: ["watchkeeping", "handover", "stcw"],
    relatedTopicIds: ["topic-watchkeeping"],
    examinerTransition: "Good. I'm going to move you on — I'd like to talk about passage planning.",
    steps: [
      {
        id: "chain-joining-handover-1",
        promptText: "What information would you expect to receive during a formal watch handover?",
        modelAnswer: "A proper watch handover covers: the vessel's current position, course, and speed; the intended track and next waypoint; any traffic in the area and actions already taken; weather conditions and forecast; Master's standing orders and night orders; the state of all navigation equipment; any defects or abnormalities; the last position fix and the next one due; autopilot or hand steering status; depth and UKC; and any outstanding orders from the Master. I would not accept the watch if I was not satisfied I had a full picture, and I would never accept the watch in the middle of a critical manoeuvre.",
        keyPoints: [
          "Position, course, speed, planned track",
          "Traffic situation and any actions taken",
          "Weather — current and forecast",
          "Master's orders and night orders",
          "Equipment status and defects",
          "UKC and next position fix",
          "Do not accept in a critical situation",
        ],
        markingHints: "Listen for the candidate mentioning traffic and equipment status — these are commonly missed.",
      },
      {
        id: "chain-joining-handover-2",
        promptText: "Right — while you're still in the handover, you notice the previous OOW has not updated the chart for the latest Notice to Mariners. What do you do?",
        modelAnswer: "I would note the discrepancy and bring it to the attention of the Master. I would check the outstanding NtMs against the charts in use for this passage and apply any corrections before we enter affected waters. Corrections should be entered in the chart correction log with the NtM number, week, and year. I would not proceed through areas covered by outstanding corrections without first applying them or informing the Master of the risk.",
        keyPoints: [
          "Note the discrepancy and inform the Master",
          "Check all NtMs against charts for this passage",
          "Apply corrections before entering affected area",
          "Log the corrections (chart correction record)",
        ],
        markingHints: "The candidate should understand the correction logging obligation, not just 'fix the chart'.",
      },
      {
        id: "chain-joining-handover-3",
        promptText: "Good. Now — what are your minimum rest requirements between watches under STCW?",
        modelAnswer: "Under STCW Regulation VIII/1 and MLC 2006, I must have a minimum of 10 hours of rest in any 24-hour period and at least 77 hours of rest in any 7-day period. The 10-hour period may be split into no more than two rest periods, but one must be at least 6 hours long. Maximum work is 14 hours in any 24-hour period and 72 hours in any 7-day period. I must record my rest hours in the approved format and these are available for Port State Control inspection. Falsification of rest records is a criminal offence.",
        keyPoints: [
          "Minimum 10 hours rest per 24-hour period",
          "Minimum 77 hours rest per 7 days",
          "10-hour rest may be split into 2 — one must be ≥6 hours",
          "Maximum 14 hours work in 24 hours / 72 hours in 7 days",
          "Records must be maintained — falsification is criminal",
        ],
        markingHints: "Look for 77 hours / 7 days — often confused with 10 hours / 24 hours only.",
      },
      {
        id: "chain-joining-handover-4",
        promptText: "Okay, one more on watchkeeping — when must you call the Master, regardless of any standing orders he has given?",
        modelAnswer: "I must always call the Master when: visibility deteriorates or I am in doubt about navigating safely in it; traffic or a specific vessel gives me concern; I have difficulty maintaining the planned track; landfall is not made when expected; the vessel's position is in doubt; any navigational equipment fails; any distress situation is encountered; or any other situation arises where I am in doubt. The principle is simple — when in doubt, call the Master. No standing order can override this duty.",
        keyPoints: [
          "Restricted or deteriorating visibility",
          "Traffic causing concern",
          "Difficulty maintaining track",
          "Landfall not made as expected",
          "Position in doubt",
          "Equipment failure",
          "Any emergency or distress",
          "'When in doubt — call the Master'",
        ],
      },
    ],
  },

  // ─── CHAIN 2: PASSAGE PLANNING ──────────────────────────────────────────
  {
    id: "chain-passage-planning",
    sortOrder: 2,
    title: "Passage Planning",
    scenario: "You are the OOW on a yacht in the Caribbean. The Master asks you to plan a passage from Antigua to St Maarten across the Anegada Passage.",
    world: "navigation",
    syllabusTag: "Passage Planning & Meteorology",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 10,
    tags: ["passage-planning", "publications"],
    relatedTopicIds: ["topic-navigation"],
    examinerTransition: "Fine. I want to move on to some coastal navigation — tides and ECDIS.",
    steps: [
      {
        id: "chain-passage-planning-1",
        promptText: "Walk me through the four stages of passage planning.",
        modelAnswer: "Passage planning has four stages: Appraisal — gathering all relevant information including charts, pilots, tidal data, weather, port information, vessel draught, and UKC requirements. Planning — plotting the intended track, identifying waypoints, setting off-track limits, identifying dangers and no-go areas, planning contingencies. Execution — carrying out the plan while maintaining continuous monitoring; deviating from the plan when necessary with the Master's agreement. Monitoring — continuous checking of position against the plan, with a look-out for changing conditions, traffic, and weather.",
        keyPoints: [
          "Appraisal: gather all relevant information",
          "Planning: plot track, waypoints, dangers, contingencies",
          "Execution: carry out the plan, notify Master of deviations",
          "Monitoring: continuous position-checking against the plan",
        ],
        markingHints: "All four stages must be named correctly. Monitoring is the most commonly omitted.",
      },
      {
        id: "chain-passage-planning-2",
        promptText: "Okay — when planning this passage, what publications would you consult in unfamiliar waters?",
        modelAnswer: "I would consult: the relevant Admiralty charts (corrected to date); Admiralty Sailing Directions (Pilots) for the area; Tidal Atlas and tide tables; List of Lights for the area; List of Radio Signals and ALRS; the Mariner's Handbook (NP100); Notices to Mariners for outstanding corrections; NAVTEX and MSI broadcasts; port entry guides and IALA region information; and the Admiralty Routing Charts for weather routing. I would also check for any relevant MSNs or MCA guidance applicable to the route.",
        keyPoints: [
          "Admiralty charts (corrected) and Sailing Directions (Pilots)",
          "Tidal atlas and tide tables",
          "List of Lights and List of Radio Signals / ALRS",
          "Mariner's Handbook NP100",
          "Notices to Mariners",
          "NAVTEX and SafetyNET",
          "Admiralty Routing Charts (for weather routing)",
        ],
      },
    ],
  },

  // ─── CHAIN 3: TIDES, ECDIS & GPS FAILURE ─────────────────────────────────
  {
    id: "chain-tides-ecdis-gps",
    sortOrder: 3,
    title: "Tides, ECDIS & GPS Failure",
    scenario: "You are navigating coastal waters and approaching a port entrance with a tidal bar. Your ECDIS is the primary navigation system and GPS has just failed.",
    world: "navigation",
    syllabusTag: "Tides & ECDIS",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 14,
    tags: ["tides", "ecdis", "gps-failure", "position-fixing"],
    relatedTopicIds: ["topic-navigation", "topic-watchkeeping"],
    examinerTransition: "Okay — let's move to departure procedures.",
    steps: [
      {
        id: "chain-tides-ecdis-gps-1",
        promptText: "GPS has just failed. What is your immediate action and how do you maintain a position fix?",
        modelAnswer: "Immediately inform the Master. Switch to alternative position-fixing methods: visual fixes using identified charted objects and compass bearings — three bearings for a cocked hat, with the best fix being a small triangle. Use radar ranges and bearings to charted objects. Cross-check with Loran or any other independent electronic position system available. Increase the frequency of fixes and plot on paper chart backup. Reduce speed if in confined or coastal waters to give more time for fixing. Alert the watch and make an entry in the bridge log. Do not rely solely on ECDIS if the GPS position is lost.",
        keyPoints: [
          "Immediate: inform Master",
          "Switch to visual fixes (3-bearing, cocked hat)",
          "Radar ranges and bearings to charted objects",
          "Cross-check with any independent electronic system",
          "Increase fix frequency, reduce speed if necessary",
          "Maintain paper chart plot",
        ],
      },
      {
        id: "chain-tides-ecdis-gps-2",
        promptText: "Right — while maintaining a visual fix, how do you calculate whether you have sufficient depth to cross a tidal bar?",
        modelAnswer: "I need: the charted depth at the bar (LAT — Lowest Astronomical Tide); the height of tide at the time of crossing from tide tables for the nearest standard port; corrections for secondary port differences if the bar is not at a standard port; and the vessel's draught. The calculation is: Available depth = charted depth + height of tide. Available UKC = available depth − draught. The available UKC must exceed the minimum required by the Master's orders or company policy (typically 10–15% of draught or a fixed minimum such as 0.5 m). I should also consider wave action on the bar, which can reduce effective UKC significantly.",
        keyPoints: [
          "Charted depth is given to LAT (Lowest Astronomical Tide)",
          "Height of tide from tide tables (standard or secondary port)",
          "Available depth = charted depth + height of tide",
          "UKC = available depth − draught",
          "UKC must exceed company/Master's minimum",
          "Consider wave action on the bar",
        ],
      },
      {
        id: "chain-tides-ecdis-gps-3",
        promptText: "Let's push this a bit — what are the key limitations of ECDIS that an OOW must be aware of?",
        modelAnswer: "ECDIS depends on accurate and up-to-date chart data — it is only as good as the ENCs loaded. If ENCs are not kept current with NtMs, the system may show outdated information. Sensor input failures (GPS, gyro, log) can give incorrect position or COG/SOG data without obvious warnings. Display resolution and scale can create false confidence — zooming in beyond the chart's intended scale makes the chart appear more precise than it is. Certain features visible on paper charts may not be displayed if the wrong display mode is selected. ECDIS does not replace the need for a proper radar and visual look-out. ECDIS must have a backup system — paper chart or second ECDIS. Alarms must be set correctly or they become noise and are ignored.",
        keyPoints: [
          "Only as good as the ENC data — must be updated",
          "Sensor failures can give wrong position silently",
          "Zooming in beyond intended scale gives false precision",
          "Features may be hidden if wrong display mode selected",
          "Does not replace radar and visual look-out",
          "Backup (paper or second ECDIS) is mandatory",
          "Alarm management — incorrectly set alarms are ignored",
        ],
        isOptional: true,
      },
      {
        id: "chain-tides-ecdis-gps-4",
        promptText: "Okay, staying on tides — what is the difference between a Standard Port and a Secondary Port in tidal predictions?",
        modelAnswer: "A Standard Port is a port for which the UKHO publishes full tidal predictions in the Admiralty Tide Tables — giving times and heights of high water and low water for every day of the year. A Secondary Port is a port near a Standard Port for which only tidal differences are published. To find the tide at a Secondary Port, I apply the time difference and height difference (from ATT Vol 1 or pilot) to the Standard Port predictions. The differences are interpolated based on the actual height at the Standard Port. Secondary Port corrections must be applied carefully — the interpolation can introduce errors in areas where the tidal regime differs significantly from the standard port.",
        keyPoints: [
          "Standard Port: full daily predictions in ATT",
          "Secondary Port: time and height differences only",
          "Apply differences to Standard Port figure by interpolation",
          "Care needed where tidal regime differs from standard port",
        ],
      },
    ],
  },

  // ─── CHAIN 4: DEPARTURE DECK DUTIES ──────────────────────────────────────
  {
    id: "chain-departure-deck",
    sortOrder: 4,
    title: "Departure Deck Duties",
    scenario: "You are OOW on a yacht preparing to depart from a Mediterranean port. It is 0700 and you have been tasked with preparing the vessel for sea.",
    world: "ship_operations",
    syllabusTag: "Deck Operations & Stability",
    suitableFor: ["standard", "examiner_pressure"] as OralMockPressure[],
    estimatedMinutes: 11,
    tags: ["departure", "pre-sea-checks", "mooring", "stability"],
    relatedTopicIds: ["topic-stability", "topic-seaworthiness"],
    examinerTransition: "Right, I want to look at navigation lights.",
    steps: [
      {
        id: "chain-departure-deck-1",
        promptText: "What checks would you carry out on deck before departure?",
        modelAnswer: "Before departure I would: check and stow all mooring lines and fenders; ensure anchors are secured for sea; check navigation lights are operational; test the foghorn; verify all watertight closures — hatches, ports, and companionways — are dogged shut; check the bilges; verify life-saving equipment is correctly stowed and serviceable; confirm fire-fighting equipment is in place; check the bridge equipment is operational (radar, GPS, ECDIS, AIS, VHF); brief the deck crew on the departure plan; confirm the engine is ready from the Chief Engineer. I would also ensure the vessel's stability is satisfactory for the passage — checking against the stability booklet.",
        keyPoints: [
          "Mooring lines and fenders stowed, anchors secured",
          "Navigation lights tested",
          "Watertight closures secured",
          "Bilge check",
          "LSA and fire equipment in place",
          "Bridge equipment operational",
          "Engine readiness confirmed",
          "Stability check against booklet",
        ],
      },
      {
        id: "chain-departure-deck-2",
        promptText: "Fine. What do you understand by the term 'seaworthiness' and who is responsible for ensuring the vessel is seaworthy?",
        modelAnswer: "Seaworthiness means the vessel is in a fit and proper condition for the intended voyage: structurally sound; properly manned for the passage; equipped with the required navigational and safety equipment in working order; with adequate fuel, water, and provisions; stable and properly loaded. The ultimate legal responsibility for seaworthiness lies with the Owner. Operationally, the Master is responsible for ensuring the vessel is seaworthy before departure. As OOW, I have a duty to report any defect or condition I am aware of that could affect seaworthiness.",
        keyPoints: [
          "Seaworthy = fit for the voyage: structure, crew, equipment, stores, stability",
          "Legal responsibility: Owner",
          "Operational responsibility before departure: Master",
          "OOW duty: report known defects affecting seaworthiness",
        ],
      },
      {
        id: "chain-departure-deck-3",
        promptText: "Let's make it harder — you notice that the vessel's fuel tanks are filled asymmetrically. What is the potential stability concern and how do you address it?",
        modelAnswer: "Asymmetric loading creates a free surface effect in the partially filled tanks, which reduces the vessel's effective metacentric height (GM) and therefore reduces initial stability. It may also cause a list if the weight distribution is uneven. I would address it by: checking the stability booklet or loading computer to ensure the vessel's GM remains positive and adequate with the current loading; if a list exists, equalising the fuel load between port and starboard tanks; ensuring the free surface effect of each tank is accounted for in the stability calculation. I would report the situation to the Master before departure.",
        keyPoints: [
          "Asymmetric filling creates list and reduces effective GM",
          "Free surface effect reduces stability",
          "Check GM against stability booklet/loading computer",
          "Equalise fuel between port and starboard tanks",
          "Report to Master before departing",
        ],
        isOptional: true,
      },
    ],
  },

  // ─── CHAIN 5: NAVIGATION LIGHTS ──────────────────────────────────────────
  {
    id: "chain-nav-lights",
    sortOrder: 5,
    title: "Navigation Lights Recognition",
    scenario: "It is night watch. You are observing various light configurations from the bridge.",
    world: "navigation",
    syllabusTag: "Navigation Lights",
    suitableFor: ["standard", "examiner_pressure"] as OralMockPressure[],
    estimatedMinutes: 10,
    tags: ["nav-lights", "colregs"],
    relatedTopicIds: ["topic-nav-lights"],
    examinerTransition: "Good. Next — I want to talk about GMDSS, SART, and EPIRB.",
    steps: [
      {
        id: "chain-nav-lights-1",
        promptText: "You see two white masthead lights, with the forward one lower than the after one, and green and red sidelights visible. What type of vessel is this and what action might be required?",
        modelAnswer: "This is a power-driven vessel over 50 metres in length, on a head-on aspect — I can see both sidelights. Two masthead lights are required for vessels over 50 metres. The forward masthead light is lower than the after, which is correct. Head-on situation: Rule 14 applies — both vessels are required to alter course to starboard so as to pass port to port. I should alter my course to starboard and sound one short blast.",
        keyPoints: [
          "Two masthead lights (forward lower) + sidelights = power-driven vessel over 50 m",
          "Head-on: both sidelights visible",
          "Rule 14: both vessels alter to starboard, pass port to port",
          "Sound 1 short blast when altering to starboard",
        ],
      },
      {
        id: "chain-nav-lights-2",
        promptText: "Right — you now see a single white all-round light with no other lights. What could this vessel be and what is your duty?",
        modelAnswer: "A single white all-round light with no other lights could be: a vessel at anchor under 50 metres in length — Rule 30(b) allows a single all-round white light at anchor; or a vessel less than 7 metres at anchor in a location away from a fairway; or a sailing vessel or power-driven vessel less than 7 metres showing only a white light if impracticable to show required lights. I must assume the vessel may be at anchor and treat it as an obstruction. I should alter course well clear, maintaining a careful watch. If the vessel is in a traffic separation scheme or fairway, her anchor light obligation is greater.",
        keyPoints: [
          "Single white all-round: vessel at anchor <50 m, or small vessel showing white only",
          "Could be at anchor — treat as obstruction",
          "Alter clear and maintain careful watch",
          "Rule 30(b): vessel at anchor <50 m — single all-round white",
        ],
      },
      {
        id: "chain-nav-lights-3",
        promptText: "Let's push this — what lights does a vessel not under command show at night, and does this change the COLREGs hierarchy?",
        modelAnswer: "A vessel not under command (NUC) shows two all-round red lights in a vertical line, plus sidelights and sternlight if making way (Rule 27(a)). She shows no masthead lights. The COLREGs hierarchy is changed: under Rule 18, a NUC vessel is one of the highest priority vessels — all other power-driven vessels must keep out of the way of a NUC. Only a vessel constrained by her draught has equal or arguably higher priority in some interpretations. In practice, on seeing NUC lights I would give the vessel a very wide berth, assume she cannot manoeuvre, and take early and substantial action to avoid her.",
        keyPoints: [
          "NUC lights: two all-round red lights vertically + sidelights/sternlight if making way",
          "No masthead lights",
          "Rule 18: highest priority — all PDV must keep clear of NUC",
          "Give wide berth — assume cannot manoeuvre",
        ],
        isOptional: true,
      },
    ],
  },

  // ─── CHAIN 6: RADAR, SART & EPIRB ────────────────────────────────────────
  {
    id: "chain-radar-sart-epirb",
    sortOrder: 6,
    title: "Radar, SART & EPIRB",
    scenario: "You are on night watch offshore. You pick up an unusual contact on radar that does not match any AIS target. Shortly after, a MAYDAY is heard on VHF.",
    world: "emergencies",
    syllabusTag: "Radar & GMDSS",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 13,
    tags: ["radar", "sart", "epirb", "distress", "gmdss"],
    relatedTopicIds: ["topic-distress-comms", "topic-gmdss"],
    examinerTransition: "Good. I want to test you on some COLREGs situations — starting with restricted visibility.",
    steps: [
      {
        id: "chain-radar-sart-epirb-1",
        promptText: "You suspect the unusual radar contact may be a SART. How do you confirm this and what action do you take?",
        modelAnswer: "A SART (Search and Rescue Transponder) paints a distinctive pattern on radar — a line of 12 blips extending outward from the contact on the bearing of the SART, caused by the SART sweeping across the radar frequency. To confirm: switch to 3 NM range or less and look for the characteristic 12-dot pattern extending 7.5 NM away from the SART in the direction away from the radar. Action: immediately call the Master; plot the bearing and range of the SART; call the MAYDAY relay on Channel 16 if not already done; alter course towards the SART; maintain contact and inform MRCC via DSC or voice. Do not switch the radar off — it activates the SART.",
        keyPoints: [
          "SART shows as 12 dots extending 7.5 NM outward from contact",
          "Confirm by switching to short range (3 NM or less)",
          "Call Master immediately",
          "Plot bearing and range, alter course towards SART",
          "Contact MRCC and broadcast on Ch 16",
          "Do not switch radar off — it activates the SART",
        ],
      },
      {
        id: "chain-radar-sart-epirb-2",
        promptText: "Okay — while you're dealing with that contact, a MAYDAY is received on VHF Ch 16. What is your immediate action?",
        modelAnswer: "Acknowledge that I am listening and record the details. Inform the Master immediately. Record the time, position, vessel name, nature of distress, number of persons on board, and any other information given. If no coastguard or MRCC acknowledges within a few minutes, I should transmit a MAYDAY Relay on behalf of the vessel in distress. Plot the distress position on the chart. Monitor Ch 16 continuously. Prepare the vessel for any possible SAR assistance role — check if we are the nearest vessel. Do not transmit unnecessarily on Ch 16 during the distress traffic. Alert the crew if we are proceeding to assist.",
        keyPoints: [
          "Record all distress details immediately",
          "Inform Master",
          "Plot position and assess if we are nearest vessel",
          "If no acknowledgement — transmit MAYDAY Relay",
          "Monitor Ch 16, reduce unnecessary transmissions",
          "Prepare to assist if directed",
        ],
      },
      {
        id: "chain-radar-sart-epirb-3",
        promptText: "Right — let me test your GMDSS knowledge. What is the difference between an EPIRB and a SART, and what signals do they transmit?",
        modelAnswer: "An EPIRB (Emergency Position Indicating Radio Beacon) is a float-free or manually activated beacon that transmits on 406 MHz to the Cospas-Sarsat satellite system, sending a unique registration code and GPS position to MRCC. It gives a SAR authority the vessel identity and approximate position within minutes. A SART (Search and Rescue Transponder) is a radar transponder that activates when it detects a vessel's X-band (9 GHz) radar sweep and re-transmits on the same frequency, painting a line of 12 dots on the searching vessel's radar. A SART helps ships and helicopters home in on the survivor once the search area has been narrowed. They serve different purposes: the EPIRB alerts the world to a distress; the SART helps the rescuer find the survivor's exact location.",
        keyPoints: [
          "EPIRB: 406 MHz to Cospas-Sarsat satellite — alerts MRCC",
          "EPIRB transmits unique vessel ID and GPS position",
          "SART: X-band radar transponder — 12 dots on radar screen",
          "SART helps rescuer home in — short-range homing aid",
          "EPIRB = alert; SART = homing",
        ],
        isOptional: true,
      },
      {
        id: "chain-radar-sart-epirb-4",
        promptText: "Let's take it further — what is the On-Scene Co-ordinator (OSC) and what is your role if you are assigned as OSC?",
        modelAnswer: "The On-Scene Co-ordinator is a vessel or aircraft designated by the MRCC to coordinate the search and rescue efforts at the scene. As OSC I would: maintain communication with MRCC on the designated co-ordination frequency; direct other assisting vessels and aircraft in the search pattern as assigned by the MRCC or as per IAMSAR guidance; log all communications, actions, and sightings; relay information between surface units and MRCC; and advise the MRCC of conditions on scene. I must follow the IAMSAR Manual for search patterns and not improvise without MRCC authority. I would use search patterns such as Expanding Square or Parallel Track depending on the area to be searched and conditions.",
        keyPoints: [
          "OSC: vessel or aircraft designated by MRCC to coordinate on-scene",
          "Maintain communications with MRCC",
          "Direct other vessels/aircraft in assigned search patterns",
          "Log all actions and sightings",
          "Follow IAMSAR — do not improvise without MRCC authority",
          "Common patterns: Expanding Square, Parallel Track",
        ],
      },
    ],
  },

  // ─── CHAIN 7: RESTRICTED VISIBILITY ──────────────────────────────────────
  {
    id: "chain-restricted-visibility",
    sortOrder: 7,
    title: "Restricted Visibility & Rule 19",
    scenario: "You are on watch. Visibility has reduced to 500 metres in fog. You are in coastal waters at 12 knots. A radar contact is detected ahead.",
    world: "navigation",
    syllabusTag: "COLREGs — Restricted Visibility",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 13,
    tags: ["colregs", "rule-19", "fog", "restricted-visibility", "radar"],
    relatedTopicIds: ["topic-colregs", "topic-radar-plotting"],
    examinerTransition: "Right. Let's look at some navigational situations — crossing scenarios and COLREGs.",
    steps: [
      {
        id: "chain-restricted-visibility-1",
        promptText: "Visibility has dropped to 500 metres. What is your immediate action?",
        modelAnswer: "Immediate actions: call the Master immediately — this is one of the specific situations requiring notification. Reduce speed to safe speed for the conditions — Rule 6 requires safe speed at all times, and in restricted visibility this must allow stopping in half the visible distance at minimum. Commence sounding fog signals — one prolonged blast at intervals not exceeding 2 minutes (Rule 35(a) — vessel making way through the water). Post a dedicated radar watch and a look-out forward listening for signals. Switch on navigation lights. Plot all radar contacts. Close all watertight and weathertight openings. Alert the engine room to stand by for manoeuvring.",
        keyPoints: [
          "Call the Master immediately",
          "Reduce to safe speed (at minimum: stop in half visible distance)",
          "Sound fog signals: 1 prolonged blast every 2 minutes (making way)",
          "Radar watch — plot all contacts",
          "Post bow look-out for fog signals",
          "Navigation lights on",
          "Engine room on standby",
        ],
      },
      {
        id: "chain-restricted-visibility-2",
        promptText: "Right — what is 'safe speed' in restricted visibility and how do you determine it?",
        modelAnswer: "Safe speed is defined in Rule 6. It is the speed at which a vessel can take proper and effective action to avoid collision and stop within an appropriate distance. Factors to consider include: visibility; traffic density; manoeuvrability of the vessel; background light at night; the state of wind, sea, and current and proximity of hazards; the draught in relation to available depth; and the state and reliability of radar. In restricted visibility, as a minimum guide, the vessel should be able to stop in half the visible distance — so at 500 m visibility, stopping distance should be 250 m or less. For a large vessel with poor stopping power, the required speed may be very low indeed.",
        keyPoints: [
          "Rule 6: speed at which effective avoiding action can be taken and vessel stopped in time",
          "Factors: visibility, traffic, manoeuvrability, wind/sea, hazards",
          "Minimum guide: stop in half the visible distance",
          "500 m visibility → stopping distance ≤250 m",
          "Large vessels with poor stopping may need very low speed",
        ],
      },
      {
        id: "chain-restricted-visibility-3",
        promptText: "Okay — a radar contact appears 2 NM ahead, crossing your bow. What does Rule 19 require?",
        modelAnswer: "Rule 19 governs conduct in restricted visibility. Under Rule 19(d), if a vessel detects by radar alone the presence of another vessel, she shall determine if a close-quarters situation is developing and/or risk of collision exists. If it does, she shall take avoiding action in ample time. The action shall avoid: an alteration of course to port for a vessel forward of the beam (other than for overtaking); and an alteration of course towards a vessel abeam or abaft the beam. In restricted visibility, altering to starboard is generally the preferred action for a contact forward of the beam. I should also consider reducing speed or stopping to let the contact pass.",
        keyPoints: [
          "Rule 19(d): take avoiding action in ample time if risk of collision",
          "Avoid: altering to port for a contact forward of the beam",
          "Avoid: altering course towards a vessel abeam or abaft",
          "Preferred: alter to starboard for contacts forward of beam",
          "Reducing speed or stopping is also valid",
          "No automatic stand-on/give-way hierarchy in restricted visibility",
        ],
        markingHints: "The candidate must correctly state that Rule 19 removes the stand-on/give-way hierarchy and replaces it with the specific restrictions on actions.",
      },
      {
        id: "chain-restricted-visibility-4",
        promptText: "Good. What sound signal would you make if you are underway but stopped and making no way through the water in fog?",
        modelAnswer: "Under Rule 35(b), a vessel underway but stopped and making no way through the water shall sound two prolonged blasts at intervals of not more than 2 minutes. This distinguishes her from a vessel making way through the water (1 prolonged blast). I should never confuse this with the vessel at anchor signal, which is a vessel of 100 metres or more ringing a bell forward rapidly for 5 seconds at intervals not exceeding 1 minute.",
        keyPoints: [
          "Underway making way: 1 prolonged blast every 2 minutes",
          "Underway, stopped, no way: 2 prolonged blasts every 2 minutes",
          "At anchor (under 100 m): rapid bell for 5 seconds every minute",
          "Rule 35 governs sound signals in restricted visibility",
        ],
      },
    ],
  },

  // ─── CHAIN 8: COLLISION RISK & COLREGs ───────────────────────────────────
  {
    id: "chain-collision-colregs",
    sortOrder: 8,
    title: "Collision Risk & COLREGs Actions",
    scenario: "You are on the bridge on a clear night. You have a contact on radar at 5 NM, bearing 005°, your course is 050° at 10 knots. The contact appears to be on a steady bearing and closing.",
    world: "navigation",
    syllabusTag: "COLREGs — Collision Avoidance",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 16,
    tags: ["colregs", "collision-avoidance", "radar"],
    relatedTopicIds: ["topic-colregs", "topic-radar-plotting"],
    examinerTransition: "Okay — I'm going to test your radar plotting technique now.",
    steps: [
      {
        id: "chain-collision-colregs-1",
        promptText: "How do you determine if there is a risk of collision?",
        modelAnswer: "Risk of collision exists if the compass bearing of an approaching vessel does not appreciably change. I would take a series of radar bearings and ranges at regular intervals — typically every 3 minutes — and plot them on the radar or on paper. If the bearing remains steady or nearly so, risk of collision must be assumed. I would also assess the CPA (Closest Point of Approach) using the radar plot. If the CPA is uncomfortably small, action must be taken regardless of whether a formal risk of collision exists under Rule 8. I would also use AIS to determine the contact's identity, course, and speed, but I would not rely on AIS alone — radar and visual observation are primary.",
        keyPoints: [
          "Risk of collision: if bearing does not appreciably change",
          "Take regular radar bearings and ranges over time",
          "If CPA is small — action must be taken",
          "Plot TCPA and CPA",
          "AIS supplements but does not replace radar",
          "COLREGs Rule 7: use all available means",
        ],
      },
      {
        id: "chain-collision-colregs-2",
        promptText: "Right — the contact is confirmed as a power-driven vessel on your starboard bow on a crossing course. You are the give-way vessel. What action does COLREGs require of you?",
        modelAnswer: "Rule 15 — crossing situation: the vessel which has the other on her starboard side shall keep out of the way. As the give-way vessel under Rule 16, I must take early and substantial action to keep well clear. The action under Rule 8 must be large enough to be readily apparent to the other vessel and must not result in another close-quarters situation. I should alter course to starboard to pass astern of the other vessel, or reduce speed, or stop, as appropriate. I would avoid altering course to port if the other vessel is forward of the beam. Sound signals: one short blast if altering to starboard; two short blasts if altering to port.",
        keyPoints: [
          "Rule 15: give-way vessel has the other on her starboard side",
          "Rule 16: take early and substantial action to keep well clear",
          "Rule 8: action must be large, readily apparent, no new close-quarters",
          "Preferred: alter to starboard to pass astern",
          "Avoid: altering to port if other is forward of beam",
          "Sound signals: 1 short = starboard; 2 short = port",
        ],
      },
      {
        id: "chain-collision-colregs-3",
        promptText: "Good — you have taken avoiding action but the other vessel has not responded and you are in extremis. What does Rule 17 require of you?",
        modelAnswer: "Rule 17 covers the stand-on vessel — in extremis it also applies to me as I consider whether we have reached a situation where collision cannot be avoided by the give-way vessel alone. Rule 17(b) states that when it becomes apparent that the vessel required to keep out of the way is not taking appropriate action, the stand-on vessel shall take such action as will best aid to avoid collision. Under Rule 2(b) — the general prudence rule — in a situation where action is necessary, any departure from the rules may be made to avoid immediate danger. In extremis I should take the most effective action available — typically a large alteration of course — while sounding five short blasts (danger signal under Rule 34(d)).",
        keyPoints: [
          "Rule 17(b): stand-on vessel may take action when give-way fails to act",
          "Rule 2(b): general prudence — depart from rules to avoid immediate danger",
          "In extremis: take largest, most effective action available",
          "Sound five short blasts — the danger/doubt signal (Rule 34d)",
          "Action must be positive, substantial, and immediate",
        ],
        isOptional: true,
      },
      {
        id: "chain-collision-colregs-4",
        promptText: "Staying on the rules — what is the Rule 5 obligation and what does it require in practice?",
        modelAnswer: "Rule 5 requires that every vessel shall at all times maintain a proper look-out by sight and hearing as well as by all available means appropriate in the prevailing circumstances and conditions so as to make a full appraisal of the situation and of the risk of collision. In practice this means: a dedicated look-out at all times — never relying on electronic means alone; visual scanning of the horizon and overhead; listening for fog signals; using radar at appropriate range scales; monitoring AIS; and maintaining a proper watch schedule to ensure the look-out is alert. A single OOW on the bridge alone at night is not normally sufficient — an additional look-out should be posted when required.",
        keyPoints: [
          "Rule 5: proper look-out at all times by all available means",
          "Sight, hearing, radar, AIS — all must be used",
          "Never rely on electronics alone",
          "Dedicated look-out — not OOW alone in high-traffic/low-vis",
          "Full appraisal of collision risk at all times",
        ],
      },
      {
        id: "chain-collision-colregs-5",
        promptText: "Right — I'm going to give you a multi-vessel scenario. You're on course 000°T at 8 knots. Vessel Alpha bears 040°T at 3 NM — you can see her green sidelight only, and her bearing is steady. Vessel Bravo bears 350°T at 4 NM — you can see both sidelights, suggesting a near head-on approach. Tell me your obligation to each vessel, which rules apply, and exactly what action you take.",
        modelAnswer: "This is a complex two-vessel situation requiring immediate analysis. For Vessel Alpha: bearing 040°T, green sidelight visible — I am seeing her starboard side, which means she is heading roughly toward me and has me on her port side. This is a crossing situation: Alpha is to my starboard side — I am the give-way vessel under Rule 15, Alpha is the stand-on vessel. Her steady bearing confirms risk of collision. Under Rule 16 I must take early and substantial action. The correct action is to alter course to starboard to pass astern of Alpha, ensuring I do not create a new close-quarters situation with Bravo. For Vessel Bravo: bearing 350°T, both sidelights visible — this is a head-on situation. Under Rule 14, both vessels must alter course to starboard so as to pass port to port. I should make a substantial alteration to starboard and sound one short blast. The combined action — altering well to starboard — is likely to resolve both situations simultaneously, passing astern of Alpha and to the starboard of Bravo. After altering, I re-check both contacts and monitor for effectiveness of the action. I would inform the Master and note all actions in the log.",
        keyPoints: [
          "Alpha (green light only, bearing 040°): crossing — I am give-way (Rule 15)",
          "Give-way action for Alpha: alter to starboard, pass astern",
          "Bravo (both sidelights, bearing 350°): head-on — Rule 14, both alter starboard",
          "One action (substantial starboard alteration) may resolve both contacts",
          "Verify effectiveness by re-observing bearings and CPA after alteration",
          "Call the Master — complex multi-vessel situation",
          "Sound one short blast when altering to starboard",
        ],
        markingHints: "The candidate must correctly identify both scenarios — crossing for Alpha (Rule 15) and head-on for Bravo (Rule 14). Key error: treating Bravo as a crossing vessel when both sidelights are visible.",
      },
    ],
  },

  // ─── CHAIN 9: RADAR PLOTTING ──────────────────────────────────────────────
  {
    id: "chain-radar-plotting",
    sortOrder: 9,
    title: "Radar Plotting & Collision Avoidance",
    scenario: "You are OOW on a vessel making 12 knots on course 090°T in good visibility. The examiner will work through your radar plotting technique, display modes, target vector interpretation, and collision avoidance decisions.",
    world: "navigation",
    syllabusTag: "Radar & Collision Avoidance",
    suitableFor: ["standard", "examiner_pressure", "rapid_fire"] as OralMockPressure[],
    estimatedMinutes: 18,
    tags: ["radar", "radar-plotting", "cpa", "tcpa", "collision-avoidance", "colregs", "sea-stabilised", "ground-stabilised"],
    relatedTopicIds: ["topic-radar-plotting", "topic-colregs"],
    examinerTransition: "Good. Last section — buoyage.",
    steps: [
      {
        id: "chain-radar-plotting-1",
        promptText: "Explain the difference between sea-stabilised and ground-stabilised radar, and between relative motion and true motion displays. How does your choice affect how you interpret target vectors and trails?",
        modelAnswer: "These are two separate but related settings. Stabilisation refers to what the radar uses as its reference: Sea-stabilised uses the vessel's own heading and speed through water (STW from the log). Vectors show the target's heading and speed through the water. Trails show the target's track through the water. An anchored vessel will appear to have a vector in the direction of the tidal stream — because relative to the water, the anchored vessel is indeed moving, carried by the current. Ground-stabilised uses COG and SOG from GPS. Vectors show the target's actual course and speed over the ground. An anchored vessel shows zero vector — correctly, as it is not moving over the ground. A vessel steaming into a 2-knot tide will show a vector that is its actual track over the ground, which may differ significantly from its heading. Ground-stabilised is generally preferred for collision avoidance in tidal waters because it shows what targets are actually doing over the ground and correctly identifies anchored vessels. Display mode is separate: Relative motion — own ship is fixed at the centre of the display. All target trails show the motion of targets relative to own ship. The relative track is what determines CPA — the nearest point the relative track passes to own ship's position (the centre). True motion — own ship moves across the display at its own COG/SOG. Targets show their true tracks. True motion is better for situational awareness and identifying anchored vessels, and for understanding what the whole traffic picture actually looks like. Most watchkeepers use relative motion for collision avoidance calculations and true motion for situational overview. These two pairs of settings are independent — you can have relative motion sea-stabilised, relative motion ground-stabilised, true motion sea-stabilised, or true motion ground-stabilised. For MCA exam purposes: understand all four combinations and their effects on how vectors and trails appear.",
        keyPoints: [
          "SEA-STABILISED: reference = water; vectors = heading + STW; anchored vessel shows tidal stream vector",
          "GROUND-STABILISED: reference = ground/GPS; vectors = COG + SOG; anchored vessel shows zero vector",
          "Ground-stabilised preferred for collision avoidance in tidal waters",
          "RELATIVE MOTION: own ship fixed at centre; trails = relative track; CPA read directly from display",
          "TRUE MOTION: own ship moves across display; trails = true track over ground",
          "True motion better for situational awareness; relative motion better for CPA/TCPA calculation",
          "These two settings are independent: RM/TM and sea/ground stabilisation can be combined any way",
        ],
        markingHints: "Many candidates confuse sea/ground stabilisation with relative/true motion — these are two different settings. Ensure the candidate explains how an anchored vessel appears differently in each stabilisation mode.",
      },
      {
        id: "chain-radar-plotting-2",
        promptText: "Good. On a relative motion display, how do you tell from the target trail and vector alone whether you have a head-on, crossing, or overtaking situation — before you even consult AIS?",
        modelAnswer: "In relative motion, the target trail shows the motion of the target relative to own ship. The relative track — the direction and extension of that trail — tells you the geometry of the encounter. HEAD-ON: The relative track of the target comes from ahead (from the direction own ship is heading — roughly from the top of the display on a north-up or from the heading marker direction). The relative velocity is high — roughly the sum of both vessels' speeds. The trail will point roughly from ahead toward own ship's position (the centre). If the extended trail passes through or very near the centre, it is a collision course. HEAD-ON on radar: both vessels' true vectors point directly toward each other — if you can see true vectors on the display, the target's vector points back toward own ship. CROSSING: The relative track approaches from approximately the beam or bow quarter. The relative trail comes from one side of the display and its extension either passes ahead of own ship (it will cross your bow) or astern. On the relative display, you read whether the extension of the trail passes ahead or astern of the centre to know whether the target will cross ahead or astern. OVERTAKING: If you are being overtaken, the target approaches from astern — the trail extends from behind own ship's position on the display. The relative velocity is low — roughly the difference in speeds. If you are overtaking a slower vessel, the target appears to drift astern on the relative display — its trail points forward (ahead on the display) because relative to you, it is moving astern. The key test for a collision threat in all cases: extend the relative track line and see how close it passes to own ship's position (the centre). If it passes within your company's CPA limit — typically 1 NM or more — action is required.",
        keyPoints: [
          "HEAD-ON: relative trail comes from ahead (from heading marker direction); relative speed = sum of speeds; extended trail passes through or near centre",
          "CROSSING: relative trail approaches from the side; extension passes ahead or astern of own ship position",
          "OVERTAKING (being overtaken): trail comes from astern; low relative speed (difference of speeds)",
          "OVERTAKING (own ship overtaking): target appears to drift astern on relative display",
          "COLLISION COURSE in all cases: extended relative track passes through own ship position (centre)",
          "CPA = perpendicular distance from centre to extended relative track line",
          "Read TCPA by measuring distance from last plot to CPA point and dividing by relative speed",
        ],
        markingHints: "Check the candidate correctly describes how a head-on looks different from a fine-bow crossing on the relative display. The key is the direction from which the relative trail approaches own ship's position.",
      },
      {
        id: "chain-radar-plotting-3",
        promptText: "Explain the vector triangle used in manual radar plotting. Label each vector and tell me what each one represents.",
        modelAnswer: "The vector triangle has three sides, each representing a motion vector over the same time interval — typically 6 or 12 minutes for a manual plot. The convention I will use is: W = initial position of target plotted on the display. O = the tip of own ship's vector (own ship's displacement in the plotting interval). A = the tip of the target's true motion vector drawn from O. The three vectors are: WO — this is own ship's vector: drawn from W in the direction of own ship's course, length proportional to own ship's speed × time interval. This represents where own ship has moved during the interval. OA — this is the target's true vector: drawn from O in the direction of the target's true course, length proportional to target's true speed × time interval. This represents where the target has actually moved over the ground/water. WA — this is the relative velocity vector (relative track): drawn from W to A. This is the direction and rate of the target's motion relative to own ship. The extension of WA from W through A is the relative track — and it is this line, extended, that gives the CPA when you measure how close it passes to own ship's position (the origin O on the plot, which is where own ship 'is' in the vector triangle). To find true course and speed of the target: construct OA = WO + relative track observed. The direction of OA is the target's true course. The length of OA divided by the time interval is target's speed. This triangle is used both on paper plotting sheets and is exactly what ARPA computes electronically.",
        keyPoints: [
          "WO = own ship's vector (course + speed × time interval)",
          "OA = target's true vector (target's true course + speed × time interval)",
          "WA = relative track vector (relative motion of target with respect to own ship)",
          "Extension of WA through A gives the full relative track line",
          "CPA = perpendicular distance from own ship position to the extended WA line",
          "ARPA computes this triangle electronically from successive position fixes",
          "Same time interval must be used for all three vectors",
        ],
        markingHints: "The candidate should correctly name all three vectors and their meaning. A common error is confusing WA (relative track) with OA (target's true track). Key point: WA tells you where target moves relative to you, OA tells you where target actually goes.",
      },
      {
        id: "chain-radar-plotting-4",
        promptText: "Your plot shows: own ship course 090°T at 12 knots. Target plotted at T0: bearing 045°T, range 6 NM. At T+6 min: bearing 044°T, range 5 NM. The bearing is barely drawing, range is decreasing steadily. What do you conclude about the encounter, and what action is required?",
        modelAnswer: "From the data: range is decreasing from 6 to 5 NM in 6 minutes — the target is closing. The bearing change is very small (only 1°) — barely drawing. Under Rule 7(d), a small or negligible bearing change is a clear indication that risk of collision must be assumed. I should not wait for the bearing to become steady — it already is for all practical purposes. To assess the encounter type from the plot: the target started at 045°T (fine on my starboard bow) and the bearing has drawn slightly to port (from 045° to 044°), meaning the target is moving very slightly to port relative to me — this indicates the relative track of the target is coming from my starboard bow and heading very close to my position. This is a CROSSING situation — the target is on my starboard bow. Given the negligible bearing change, the relative track is nearly pointing at my position: risk of collision exists. I am the give-way vessel (other vessel on my starboard side — Rule 15). Under Rule 16 I must take early and substantial action. With the target at 5 NM and closing, I still have adequate time to take action — I alter course to starboard by at least 30°, sounding one short blast, to pass well astern of the target. After altering, I re-plot: the new bearing of the target should begin to draw to port more quickly (confirming I am passing astern), and the ARPA-computed CPA should increase significantly.",
        keyPoints: [
          "Bearing barely drawing (1° in 6 min) + range decreasing = risk of collision — Rule 7(d)",
          "Do NOT wait for bearing to become absolutely steady — negligible change = risk",
          "Target on starboard bow: CROSSING situation — I am give-way (Rule 15)",
          "Relative track nearly points at own ship position = collision course confirmed",
          "Rule 16: take early and substantial action — at 5 NM still have time",
          "Action: substantial starboard alteration (≥30°) to pass astern — 1 short blast",
          "Verify effectiveness: re-plot — bearing should draw more rapidly, CPA must increase",
        ],
        markingHints: "Key teaching point: 'barely drawing' is not safe — Rule 7(d) is explicit that a small bearing change means risk of collision must be assumed. Check candidate does not wait for steady bearing before acting.",
      },
      {
        id: "chain-radar-plotting-5",
        promptText: "Hard multi-contact scenario. Own ship: 000°T at 10 knots. Three contacts: Alpha — bearing 010°T, range 4 NM, bearing steady, range closing, ARPA shows CPA 0.0 NM in 12 minutes, true vector pointing 195°T at 10 knots. Bravo — bearing 090°T, range 6 NM, bearing drawing aft slowly, CPA 1.5 NM in 22 minutes, true vector pointing 350°T at 8 knots. Charlie — bearing 175°T, range 3 NM, bearing drawing aft, CPA 0.4 NM in 10 minutes, true vector pointing 355°T at 8 knots. Identify the encounter type for each contact, assign COLREGs obligations, and state your action.",
        modelAnswer: "Let me analyse each contact systematically. ALPHA: bearing 010°T (fine on starboard bow), range 4 NM, bearing steady, CPA 0.0 NM in 12 minutes — this is a direct collision course. True vector 195°T at 10 knots — target is heading SSW while I head N. We are heading nearly toward each other. Both sidelights would be visible from alpha's perspective: this is a HEAD-ON situation, Rule 14 — both vessels alter to starboard. However, the bearing is slightly to starboard (010°), which puts Alpha on my starboard side — if truly head-on, Rule 14 applies; if treating as a fine crossing, she is still on my starboard and I am give-way under Rule 15. Either way: alter course to starboard NOW — this is the most urgent contact. 0.0 NM CPA in 12 minutes demands immediate action. Minimum 30° alteration to starboard. Sound one short blast. CHARLIE: bearing 175°T, range 3 NM, CPA 0.4 NM in 10 minutes — urgent. True vector 355°T (nearly due N) at 8 knots — target is heading N, I am heading N, so Charlie is overtaking me or being overtaken. At 3 NM astern and gaining (or closing from astern), this is an OVERTAKING situation under Rule 13. Under Rule 13, the overtaking vessel keeps clear. If Charlie is overtaking me — Charlie is the give-way vessel. However, 0.4 NM CPA in 10 minutes is uncomfortably close. As stand-on vessel I should maintain course and speed under Rule 17(a)(i) but may act under 17(a)(ii) if the situation becomes close-quarters. If Charlie is failing to keep clear, I can take action under Rule 17(b). Monitor closely and be prepared to act. BRAVO: bearing 090°T (beam), CPA 1.5 NM in 22 minutes, bearing drawing aft — Bravo's relative track is passing ahead of me. 1.5 NM CPA is acceptable for now. True vector 350°T at 8 knots means Bravo is heading N-NW while I head N — we are roughly parallel or slightly converging. This is the least urgent contact; monitor. PRIORITY ORDER: Alpha (immediate action required) → Charlie (close monitoring, consider action) → Bravo (monitor). My primary action is a substantial starboard alteration to resolve Alpha. I must verify this does not worsen Charlie's CPA. Call the Master immediately.",
        keyPoints: [
          "Alpha (010°, bearing steady, 0.0 NM CPA): HEAD-ON (Rule 14) or fine crossing starboard bow (Rule 15) — either way ALTER TO STARBOARD IMMEDIATELY",
          "Head-on identification: true vectors of both ships point toward each other (090° vs 195° ≈ nearly reciprocal headings when corrected for own ship 000°)",
          "Charlie (175°, 0.4 NM CPA, 10 min): OVERTAKING — Rule 13, overtaking vessel keeps clear; as stand-on monitor and be ready to invoke Rule 17(b)",
          "Bravo (090°, bearing drawing aft, 1.5 NM CPA): crossing/parallel, passing ahead, not immediately threatening — monitor",
          "Priority: Alpha (collision course) > Charlie (close CPA astern) > Bravo (safe)",
          "After acting on Alpha: recheck all CPAs — especially Charlie",
          "Call Master; sound signals; log all actions",
        ],
        markingHints: "This is a hard question. Mark specifically: (1) correct identification of Alpha as head-on/crossing and the immediate starboard alteration; (2) correct identification of Charlie as overtaking and the Rule 13/17 logic; (3) Bravo correctly assessed as not immediately dangerous. Many candidates will miss the overtaking scenario for Charlie.",
      },
    ],
  },

  // ─── CHAIN 10: IALA BUOYAGE ────────────────────────────────────────────────
  {
    id: "chain-buoyage",
    sortOrder: 10,
    title: "IALA Buoyage System",
    scenario: "You are approaching a port in a Region A country in daylight. The entrance channel has various buoys to be identified.",
    world: "navigation",
    syllabusTag: "IALA Buoyage",
    suitableFor: ["standard", "examiner_pressure"] as OralMockPressure[],
    estimatedMinutes: 13,
    tags: ["buoyage", "iala", "lateral", "cardinal"],
    relatedTopicIds: ["topic-buoyage"],
    examinerTransition: "That's all from me — very good.",
    steps: [
      {
        id: "chain-buoyage-1",
        promptText: "You see a red can-shaped buoy with no topmark on the port side of the channel. What does this mean in IALA Region A?",
        modelAnswer: "In IALA Region A (which includes Europe, Africa, India, Australia, and much of Asia), a red buoy marks the port side of the channel when proceeding in the direction of buoyage — generally entering a port from seaward. Red = port. The buoy should be kept to my port side when going into harbour. It may show a red light with any rhythm other than those reserved for other buoy types. This is the opposite to IALA Region B (Americas, Japan, Philippines, Korea) where red marks the starboard side entering.",
        keyPoints: [
          "IALA Region A: red = port side of channel entering port",
          "Keep red buoy to port when entering",
          "Can-shaped (cylindrical) is the characteristic shape",
          "Red light, any rhythm",
          "Opposite to Region B (red = starboard entering)",
        ],
      },
      {
        id: "chain-buoyage-2",
        promptText: "Good. Describe the marks and lights of North, South, East, and West Cardinal buoys.",
        modelAnswer: "Cardinal marks indicate the safe side to pass — named for the compass point of safe water. North Cardinal: topmark — two cones pointing up; colour — black over yellow; light — VQ or Q continuous (rapid) white. South Cardinal: topmark — two cones pointing down; colour — yellow over black; light — VQ(6)+LFl or Q(6)+LFl — six rapid then a long flash white. East Cardinal: topmark — two cones pointing away (base to base, like an egg); colour — black yellow black; light — VQ(3) or Q(3) — three rapid white. West Cardinal: topmark — two cones pointing together (point to point, like a wine glass); colour — yellow black yellow; light — VQ(9) or Q(9) — nine rapid white. Memory aid: North points up; South points down; East eggs; West wine glass.",
        keyPoints: [
          "North: ▲▲ (both up) — black/yellow — VQ or Q (continuous)",
          "South: ▼▼ (both down) — yellow/black — VQ(6)+LFl or Q(6)+LFl",
          "East: ◇ (base to base) — B/Y/B — VQ(3) or Q(3)",
          "West: ► (point to point) — Y/B/Y — VQ(9) or Q(9)",
          "Memory: North up, South down, East eggs, West wine glass",
        ],
        markingHints: "Check colour sequences carefully — East is B/Y/B (black yellow black), West is Y/B/Y.",
      },
      {
        id: "chain-buoyage-3",
        promptText: "Right — what is an Isolated Danger mark and where would you find it?",
        modelAnswer: "An Isolated Danger mark is placed directly over a danger which has navigable water all around it. It marks a rock, shoal, or wreck with clear water on all sides. The mark shows: two black spheres as a topmark in a vertical line; colour — black with one or more broad horizontal red bands; light — group flashing (2) white, Fl(2). Because there is navigable water all around, I can pass on any side of the mark — but I should give it a good clearance and consult the chart for the extent of the danger it marks. This is distinct from a Cardinal mark, which specifically directs you to a safe side.",
        keyPoints: [
          "Placed directly over danger with navigable water all around",
          "Topmark: two black spheres vertically",
          "Colour: black with horizontal red bands",
          "Light: Fl(2) white",
          "Can pass on any side — but check chart for extent of danger",
        ],
      },
      {
        id: "chain-buoyage-4",
        promptText: "I'm going to describe what you see at night approaching a port entrance in IALA Region A. Three marks are in your path. Mark One bears 045°T at 0.6 NM — it shows a red pillar with Iso.R.4s. Mark Two bears 000°T at 0.9 NM, directly across your track — it has a black body with one broad horizontal red band and shows Fl(2)W. Mark Three bears 330°T at 1.3 NM — it is black-yellow-black with two cones base to base as a topmark and shows Q(3)10s. Name each mark precisely, state what it means, and describe your intended track through them.",
        modelAnswer: "Mark One — red pillar showing Iso.R.4s: this is a port lateral mark (IALA Region A). A red pillar buoy marks the port side of the channel when entering port. I keep this to my port side as I enter. Mark Two — black body with one broad horizontal red band, Fl(2)W: this is an Isolated Danger mark. It is placed directly over a danger — a rock, wreck, or shoal — with navigable water all around. Fl(2)W is the characteristic light of an isolated danger. I can pass it on any side, but must give it a wide clearance and check the chart to understand the extent of the danger beneath it. I would not pass close to it — I would deviate significantly. Mark Three — B/Y/B colouring with two cones base to base (egg topmark), Q(3)10s: this is an East Cardinal mark. It marks a danger to the west and the safe water lies to the east. Q(3) — three quick flashes — is the characteristic for East. I must pass to the east of this mark, keeping it on my port hand as I pass. My intended track: enter the channel keeping Mark One to port; pass well clear of Mark Two (Isolated Danger) giving a wide berth; locate the danger on the chart and plan to pass to the east side of Mark Three, keeping it to port.",
        keyPoints: [
          "Mark One: red pillar Iso.R.4s = port lateral (Region A) — keep to port entering",
          "Mark Two: black/red band, Fl(2)W = Isolated Danger — danger below, pass on any side but give wide clearance",
          "Mark Three: B/Y/B, egg topmark, Q(3) = East Cardinal — safe water to the EAST, pass east (keep to port)",
          "Check chart for the extent of the danger under the Isolated Danger mark",
          "Fl(2)W = isolated danger characteristic; Q(3) = East cardinal characteristic",
          "Intended track must explicitly pass east of the East Cardinal",
        ],
        markingHints: "Hard question — candidates often confuse the East cardinal topmark (base to base = eggs) with West (point to point = wine glass). Also check they pass to the correct side of each mark and understand the Isolated Danger requires a chart check.",
      },
    ],
  },
];

export const seedOralChains = buildChains(rawChains);
