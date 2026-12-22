import { Icon, MenuBarExtra } from "@raycast/api";
import { useEffect, useReducer, useRef } from "react";
import { checkStatus, signIn, type Status } from "./azure";

const indicators: Record<Status, string> = {
  "Signed in": "azure-white-signed-in.svg",
  "Sign-in required": "azure-white-sign-in-required.svg",
  "Azure CLI not found": "azure-white-unknown.svg",
  "Status unavailable": "azure-white-unknown.svg",
};

type State =
  | { phase: "checking"; status?: Status; loginFailed: boolean }
  | { phase: "signing-in"; status: Status }
  | { phase: "ready"; status: Status; loginFailed: boolean };

type Event =
  | { type: "refresh-requested" }
  | { type: "status-checked"; status: Status }
  | { type: "sign-in-requested" }
  | { type: "sign-in-finished"; failed: boolean };

const initialState: State = { phase: "checking", loginFailed: false };

function reducer(state: State, event: Event): State {
  switch (event.type) {
    case "refresh-requested":
      return state.phase === "ready" ? { ...state, phase: "checking" } : state;
    case "status-checked":
      return state.phase === "checking"
        ? { ...state, phase: "ready", status: event.status }
        : state;
    case "sign-in-requested":
      return state.phase === "ready"
        ? { phase: "signing-in", status: state.status }
        : state;
    case "sign-in-finished":
      return state.phase === "signing-in"
        ? { phase: "checking", status: state.status, loginFailed: event.failed }
        : state;
  }
}

export default function AzureCliStatus() {
  const [state, dispatch] = useReducer(reducer, initialState);
  // Menu actions can fire again before React commits the new state.
  const running = useRef(true);
  const loginController = useRef<AbortController>(null);

  async function refresh() {
    const status = await checkStatus();
    dispatch({ type: "status-checked", status });
    running.current = false;
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function login() {
    if (running.current) return;
    running.current = true;
    const controller = new AbortController();
    loginController.current = controller;
    dispatch({ type: "sign-in-requested" });

    let failed = false;
    try {
      await signIn(controller.signal);
    } catch {
      failed = !controller.signal.aborted;
    } finally {
      loginController.current = null;
      dispatch({ type: "sign-in-finished", failed });
      await refresh();
    }
  }

  const { phase, status } = state;
  const busy = phase !== "ready";
  const label = phase === "signing-in" ? "Finish signing in in your browser…" : busy ? "Checking status…" : status;

  return (
    <MenuBarExtra
      icon={status ? indicators[status] : "azure-white-unknown.svg"}
      tooltip={status ? `Azure CLI · ${status}` : "Azure CLI · Checking status"}
      isLoading={busy}
    >
      <MenuBarExtra.Item title={label ?? "Checking status…"} />
      {phase === "signing-in" && (
        <MenuBarExtra.Item title="Cancel Sign-In" icon={Icon.XMarkCircle} onAction={() => loginController.current?.abort()} />
      )}
      {state.phase !== "signing-in" && state.loginFailed && <MenuBarExtra.Item title="Azure sign-in did not complete" icon={Icon.ExclamationMark} />}
      {!busy && status !== "Azure CLI not found" && (
        <MenuBarExtra.Item title="Sign in to Azure" icon={Icon.Key} onAction={login} />
      )}
      {!busy && (
        <MenuBarExtra.Item
          title="Refresh Status"
          icon={Icon.ArrowClockwise}
          onAction={() => {
            if (running.current) return;
            running.current = true;
            dispatch({ type: "refresh-requested" });
            return refresh();
          }}
        />
      )}
    </MenuBarExtra>
  );
}
