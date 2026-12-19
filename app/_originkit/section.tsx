"use client";

// OriginKit Builder manages this file: the route wraps each section in it. When a section throws as it renders (Claude
// or a match saving its file a piece at a time, a half-written edit), React would take the whole page down and Next
// would draw its "This page couldn't load" over the site. Here the section keeps what it last showed instead (a copy
// of its last good DOM, static until it renders again) and the rest of the page goes on. The next edit renders it
// afresh: Fast Refresh retries a boundary that failed, and a server section's new payload brings new children.
// The builder's Motion panel replays a section's entrance by mounting it again (`originkit-replay` with its id, from
// app/_originkit/bridge.tsx): motion's initial → animate and whileInView only play from a fresh mount.

import { Component, Fragment, type ReactNode, createRef } from "react";

type Props = { readonly id: string; readonly children: ReactNode };
type State = { readonly failed: boolean; readonly children: ReactNode; readonly replay: number };

export class KeepSection extends Component<Props, State> {
  override state: State = { failed: false, children: this.props.children, replay: 0 };
  private readonly onReplay = (event: Event) => {
    if (event instanceof CustomEvent && event.detail === this.props.id) this.setState((state) => ({ replay: state.replay + 1 }));
  };
  private readonly marker = createRef<HTMLSpanElement>();
  // The section's last good DOM, copied as it failed; on the page beside the marker while it fails.
  private kept: Array<Node> | undefined = undefined;

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  // Said to instrumentation-client.ts, which tells the builder what broke: Next logs what a boundary caught through the
  // console.error it kept from before that file's watch was set (its own originConsoleError), so the watch never sees it.
  override componentDidCatch(error: unknown) {
    window.dispatchEvent(new CustomEvent("originkit-section-error", { detail: error }));
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.children === state.children ? null : { failed: false, children: props.children };
  }

  override componentDidMount() {
    window.addEventListener("originkit-replay", this.onReplay);
    this.place();
  }

  override componentDidUpdate() {
    this.place();
  }

  override componentWillUnmount() {
    window.removeEventListener("originkit-replay", this.onReplay);
    this.drop();
  }

  private place() {
    if (!this.state.failed) return this.drop();
    const marker = this.marker.current;
    if (marker !== null && this.kept !== undefined && this.kept[0]?.parentNode === null) marker.before(...this.kept);
  }

  private drop() {
    for (const node of this.kept ?? []) node.parentNode?.removeChild(node);
    this.kept = undefined;
  }

  override render() {
    if (!this.state.failed) return <Fragment key={this.state.replay}>{this.props.children}</Fragment>;
    if (this.kept === undefined) {
      // Rendering this fallback happens before anything is committed, so the section's last good DOM is still there.
      const wrapper = document.querySelector(`[data-section-id="${CSS.escape(this.props.id)}"]`);
      this.kept = [...(wrapper?.childNodes ?? [])]
        .filter((node) => node.nodeType === Node.TEXT_NODE || (node instanceof Element && !node.hasAttribute("data-originkit-kept")))
        .map((node) => node.cloneNode(true));
    }
    return <span ref={this.marker} hidden data-originkit-kept="" />;
  }
}
