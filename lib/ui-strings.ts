import type { ReactNode } from "react";

/** Every word the site's own code writes for a visitor, by key. Pages pass uiStringsFor(language) to client tools. */
export type UiStrings = typeof en;

const en = {
  // chrome
  menuLabel: "Menu",
  exportWav: "Download kit (WAV)",
  exported: "Saved",
  closeLabel: "Close menu",
  footerNav: "Pages",
  footerLegal: "Legal",
  footerContact: "Contact",
  skipToContent: "Skip to content",
  // loop-to-kit
  dropTitle: "Add a drum loop here",
  dropHint: "MP3, WAV or OGG · 2–10 s works best · never uploaded",
  chooseFile: "Choose file",
  chosen: "Loaded",
  addLoop: "Add a drum loop",
  addLoopHint: "Choose or drop a loop first",
  sliceLoop: "Slice this loop",
  slicing: "Slicing",
  tryDemo: "Try a demo loop",
  findingHits: "Finding hits",
  decoding: "Decoding",
  cancel: "Cancel",
  play: "Play the loop",
  pause: "Pause",
  sensitivity: "Sensitivity",
  sensitivityValue: "Sensitivity {n} of 10",
  reSlice: "Re-slice",
  hits: "hits",
  kick: "kick",
  snare: "snare",
  hiHat: "hi-hat",
  noHits: "No hits found. Raise the sensitivity and re-slice.",
  couldNotRead: "The tool couldn't read that file as audio. Try an MP3, WAV or OGG.",
  tooShort: "That file is under half a second. Give the loop at least one bar.",
  pad: "{kind} {n}",
  loopTitle: "Your loop",
  waveformLabel: "Loop waveform with the detected hits marked",
  // contact-message
  nameLabel: "Name",
  emailLabel: "Email for the reply",
  messageLabel: "Message",
  send: "Send message",
  sending: "Sending",
  contactEmpty: "Add an email and a message first",
  contactSent: "Your message is stored. We reply to the email you gave.",
  contactFailed: "The message did not go through. Try again in a minute.",
  contactRequired: "Required",
  // pricing
  salesPaused: "Sales are paused right now. Write to us and we will tell you when checkout opens.",
  onPage: "On this page",
  recommended: "Recommended",
  salesClosed: "Purchases are closed right now, so the plans below cannot be bought yet.",
  freeToolLink: "Use the free tool on the home page instead.",
  feature: "Feature",
  backTitle: "Back to the tool",
  backLine: "Everything above describes the free tool on the home page.",
  sliceALoop: "Slice a loop now",
  contactName: "Name (optional)",
  contactEmail: "Email for the reply",
  contactMessage: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactInvalid: "Check the form: an email address and a message of at least 10 characters are needed.",
  skipLabel: "Skip to content",
};

const zh: UiStrings = { ...en };

export type Language = "en" | "zh";

export function uiStringsFor(language: string | undefined): UiStrings {
  return language === "zh" ? zh : en;
}

export type Section = { id?: string; title?: string; body?: string; items?: { title?: string; body?: string }[]; steps?: { title?: string; body?: string }[] };
export type FaqItem = { question: string; answer: string };

/** Sections of a content file, with their items as a list under the body. */
export function renderSections(_sections: readonly Section[]): ReactNode[] {
  return [];
}
