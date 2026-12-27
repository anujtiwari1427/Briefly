"use client";
import { useEffect, useState, useRef } from "react";
import {
  Bell,
  ChevronDown,
  Bookmark,
  Search,
  SlidersHorizontal,
  CalendarDays,
  Users,
  Wallet,
  Gavel,
  BriefcaseBusiness,
  X,
  GraduationCap,
  Check,
  Plus,
  BookMarked,
  LayoutGrid,
  Menu,
  FileCheck2,
  FileText,
  Send,
} from "lucide-react";
const web = "https://briefly-campus-1427.vercel.app";
const hosted = "https://briefly-campus-1427.myself-0853.chatgpt.site";
const external =
  typeof window !== "undefined" && window.location.origin === web;
const api = external ? hosted : "";
const subjects = [
  "Programming",
  "Data Science",
  "Design",
  "Writing",
  "Mathematics",
  "Business",
];

const statuses = [
  "Open",
  "Bid sent",
  "In progress",
  "In review",
  "Completed",
  "Closed",
];
const money = (v: number) =>
  "₹" + v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (d: number) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
function ago(t: number) {
  let m = Math.floor((Date.now() - t) / 60000);
  return m < 1
    ? "Just now"
    : m < 60
      ? m + " min ago"
      : m < 1440
        ? Math.floor(m / 60) + " hr ago"
        : Math.floor(m / 1440) + " days ago";
}
let clerkBoot: Promise<any> | undefined;
function mailClient() {
  return (clerkBoot ??= (async () => {
    const r = await fetch("/api/google?config=1", { cache: "no-store" });
    if (!r.ok) throw Error();
    const { email } = await r.json();
    if (!email) return null;
    const script = (file: string) =>
      new Promise<void>((resolve, reject) => {
        const tag = document.createElement("script");
        tag.crossOrigin = "anonymous";
        tag.src = email.issuer + "/npm/@clerk/" + file;
        tag.setAttribute("data-clerk-publishable-key", email.publicKey);
        tag.onload = () => resolve();
        tag.onerror = () => reject(new Error("Email sign-in unavailable"));
        document.head.appendChild(tag);
      });
    await script("ui@1/dist/ui.browser.js");
    await script("clerk-js@6/dist/clerk.browser.js");
    const clerk = (window as any).Clerk;
    await clerk.load({
      ui: { ClerkUI: (window as any).__internal_ClerkUICtor },
    });
    return clerk;
  })().catch((e) => {
    clerkBoot = undefined;
    throw e;
  }));
}
function usingMail() {
  return external && localStorage.getItem("briefly-provider") === "email";
}
async function requestState(options: RequestInit) {
  if (!usingMail()) return fetch(endpoint(), options);
  const clerk = await mailClient();
  const jwt = await clerk?.session?.getToken();
  if (!jwt) return Response.json({ error: "Sign in again." }, { status: 401 });
  const headers = new Headers(options.headers);
  headers.set("X-Briefly-Email", jwt);
  return fetch(hosted + "/api/state", {
    ...options,
    credentials: "omit",
    headers,
  });
}
async function mailLogout() {
  const clerk = await mailClient();
  localStorage.removeItem("briefly-provider");
  if (clerk?.session) await clerk.signOut({ redirectUrl: web + "/" });
  else location.replace("/");
}
function EmailLogin({
  link = false,
  onStart,
}: {
  link?: boolean;
  onStart?: () => void;
}) {
  const [clerk, ready] = useState<any>(null),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (!external) return;
    let active = true;
    mailClient()
      .then((c) => {
        if (active && c) ready(c);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (failed) return <p>Email sign-in is unavailable. Try again later.</p>;
  if (!clerk) return null;
  async function start() {
    try {
      if (!clerk.session) {
        const redirect = web + "/?email-login=" + (link ? "link" : "continue");
        onStart?.();
        clerk.openSignIn({
          withSignUp: true,
          forceRedirectUrl: redirect,
          signUpForceRedirectUrl: redirect,
        });
        return;
      }
      if (link) {
        if (
          !confirm(
            "Link " +
              (clerk.user?.primaryEmailAddress?.emailAddress || "this email") +
              " to your current profile and allow it to access your assignments?",
          )
        )
          return;
        const credential = await clerk.session.getToken();
        const response = await requestState({
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "linkEmail", credential }),
        });
        if (!response.ok) {
          alert((await response.json()).error || "Could not link this email.");
          return;
        }
        await clerk.signOut({ redirectUrl: web + "/" });
      } else {
        localStorage.setItem("briefly-provider", "email");
        location.replace("/");
      }
    } catch {
      fail(true);
    }
  }
  return (
    <div>
      <button
        type="button"
        className={link ? "link" : "primary"}
        onClick={start}
      >
        {link ? "Link email login" : "Continue with email"}
      </button>
      {!link && (
        <p>
          Enter the one-time code sent to your inbox. Existing members can link
          an email from their profile first.
        </p>
      )}
    </div>
  );
}
let sdk: Promise<any> | undefined;
function googleSdk() {
  return (sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve((window as any).google.accounts.id);
    script.onerror = () => {
      sdk = undefined;
      reject(new Error("Google sign-in unavailable"));
    };
    document.head.appendChild(script);
  }));
}
function GoogleButton({ link = false }: { link?: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const [enabled, enable] = useState(false),
    [message, say] = useState("");
  useEffect(() => {
    if (!external) return;
    let active = true;
    async function start() {
      try {
        const { clientId } = await (
          await fetch("/api/google?config=1", { cache: "no-store" })
        ).json();
        if (!clientId || !active) return;
        enable(true);
        const gis = await googleSdk();
        if (!active || !slot.current) return;
        gis.initialize({
          client_id: clientId,
          auto_select: false,
          callback: async ({ credential }: { credential: string }) => {
            if (!active) return;
            if (
              link &&
              !confirm(
                "Allow this Google account to access your current Briefly profile, projects and bids?",
              )
            )
              return;
            say("Verifying your Google account…");
            try {
              const r = await fetch(
                link ? hosted + "/api/state" : "/api/google",
                {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: link ? "linkGoogle" : "login",
                    credential,
                  }),
                },
              );
              if (!r.ok) {
                say((await r.json()).error || "Please try again.");
                return;
              }
              if (!link) localStorage.setItem("briefly-provider", "google");
              location.replace("/");
            } catch {
              say("Could not connect. Please try again.");
            }
          },
        });
        gis.renderButton(slot.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: Math.min(370, window.innerWidth - 100),
        });
      } catch {
        if (active) say("Google sign-in is temporarily unavailable.");
      }
    }
    start();
    return () => {
      active = false;
    };
  }, [link]);
  return (
    <div>
      {enabled && (
        <p>
          {link
            ? "Link Google to this profile"
            : "Sign in directly with your Google account."}
        </p>
      )}
      <div ref={slot} />
      {message && <p role="status">{message}</p>}
      {enabled && !link && (
        <p>
          Already have a Briefly profile? Sign in with ChatGPT first, then link
          Google from your profile.
        </p>
      )}
    </div>
  );
}
function usingGoogle() {
  return external && localStorage.getItem("briefly-provider") === "google";
}
function endpoint() {
  return usingGoogle() ? "/api/google" : api + "/api/state";
}
async function googleLogout() {
  const r = await fetch("/api/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "logout" }),
  });
  if (!r.ok) {
    alert("Sign out failed. Please retry.");
    return;
  }
  localStorage.removeItem("briefly-provider");
  location.replace("/");
}
const examples = [
  [
    "Build a personal portfolio",
    "Create a responsive project gallery, an about page and a contact form.",
  ],
  [
    "Explore retail sales",
    "Clean a sample dataset and turn monthly trends into an interactive dashboard.",
  ],
  [
    "Design a campus event app",
    "Sketch the registration journey and prototype the key screens in Figma.",
  ],
  [
    "Edit a student newsletter",
    "Proofread the articles and suggest headlines for the next issue.",
  ],
  [
    "Plan an algebra workshop",
    "Prepare practice questions and lead a one-hour tutoring session.",
  ],
  [
    "Create a startup pitch deck",
    "Summarize the market, customers and business model in a short presentation.",
  ],
];
function Logo() {
  return (
    <a className="brand" href="#top" aria-label="Briefly home">
      <img src="/favicon.svg" alt="" />
      Briefly
    </a>
  );
}
function Art({ index }: { index: number }) {
  return (
    <span
      aria-hidden
      className="art"
      style={{
        backgroundPosition:
          (index % 3) * 50 + "% " + (index > 2 ? 100 : 0) + "%",
      }}
    />
  );
}
function Welcome({
  joining,
  busy,
  join,
  retry,
}: {
  joining: boolean;
  busy: boolean;
  join: (e: any) => void;
  retry: boolean;
}) {
  const [menu, toggle] = useState(false),
    [role, choose] = useState(0),
    [subject, select] = useState(-1),
    [intent, setIntent] = useState(""),
    [picked, setPicked] = useState("");
  const overlay = useRef<HTMLDialogElement>(null);
  const login = (goal = "", i = -1) => {
    toggle(false);
    setIntent(goal);
    select(i);
    overlay.current?.showModal();
  };
  const steps =
    role === 0
      ? [
          [
            Search,
            "Find a brief",
            "Compare the budget, deadline and skills needed for each project.",
          ],
          [
            Send,
            "Send a proposal",
            "Tell the client how you’ll approach the work and set your price.",
          ],
          [
            FileCheck2,
            "Deliver your work",
            "Share a link or delivery notes and track the client’s review.",
          ],
        ]
      : [
          [
            FileText,
            "Write a brief",
            "Describe the deliverable, choose a subject and set your budget and deadline.",
          ],
          [
            Users,
            "Choose a student",
            "Compare private proposals and accept the offer that fits your project.",
          ],
          [
            Check,
            "Review the delivery",
            "Open the submitted work and approve it when the brief is complete.",
          ],
        ];
  const faqs = [
    [
      "Who can use Briefly?",
      "Students can find projects and submit proposals. Clients can post work and choose a student. Each account has one permanent role.",
    ],
    [
      "Do I need an account?",
      "You can explore subjects here. Sign in to see live assignments, submit a bid or post a project.",
    ],
    [
      "Can other students see my bid?",
      "Only you and the client who posted the project can see your proposal and price.",
    ],
    [
      "How do payments work?",
      "Briefly currently simulates payments. It records half the agreed amount when the bid is accepted and half on approval. No money is transferred.",
    ],
  ];
  const links = (
    <>
      <a href="#subjects">Subjects</a>
      <a href="#process">How it works</a>
      <a href="#faq">FAQs</a>
    </>
  );
  return (
    <div className="home" id="top">
      <header>
        <div className="wrap bar">
          <Logo />
          {!joining && (
            <>
              <nav
                className={menu ? "expanded" : ""}
                onClick={() => toggle(false)}
              >
                {links}
              </nav>
              <div className="tools">
                <button className="plain" onClick={() => login()}>
                  Sign in
                </button>
                <button
                  className="primary"
                  onClick={() => login("Get started")}
                >
                  Get started
                </button>
                <button
                  className="hamb"
                  aria-label="Menu"
                  aria-expanded={menu}
                  onClick={() => toggle(!menu)}
                >
                  {menu ? <X /> : <Menu />}
                </button>
              </div>
            </>
          )}
        </div>
      </header>
      {joining ? (
        <main className="wrap enroll">
          <div className="panel">
            <h1>Create your profile</h1>
            <p>Choose a permanent role for this account.</p>
            <form onSubmit={join}>
              <label>
                Display name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  pattern=".*[^ ].*"
                  maxLength={50}
                  placeholder="Your name"
                />
              </label>
              {["Student", "Client"].map((name, i) => (
                <label
                  key={name}
                  className={"choice " + (picked === name ? "chosen" : "")}
                >
                  <input
                    required
                    type="radio"
                    name="role"
                    value={name}
                    onChange={() => setPicked(name)}
                  />
                  {i ? <BriefcaseBusiness /> : <GraduationCap />}
                  <span>
                    <b>{name}</b>
                    <small>
                      {i
                        ? "Post briefs and review proposals"
                        : "Find projects and submit bids"}
                    </small>
                  </span>
                </label>
              ))}
              <button className="primary" disabled={busy || !picked}>
                {busy ? "Creating profile…" : "Create account"}
              </button>
            </form>
            {usingMail() ? (
              <button className="link" onClick={mailLogout}>
                Use another account
              </button>
            ) : usingGoogle() ? (
              <button className="link" onClick={googleLogout}>
                Use another account
              </button>
            ) : (
              <a href={api + "/signout-with-chatgpt?return_to=/"} target="_top">
                Use another account
              </a>
            )}
          </div>
        </main>
      ) : (
        <main>
          <section className="intro">
            <div className="wrap introGrid">
              <div className="copy">
                <h1>
                  Real projects.
                  <br />
                  <span>Student talent.</span>
                </h1>
                <p>
                  Find projects that build your portfolio, or hire skilled
                  students to bring your ideas to life.
                </p>
                <div className="ctas">
                  <button
                    className="primary"
                    onClick={() => login("Find projects")}
                  >
                    <Search />
                    Find projects
                  </button>
                  <button
                    className="outline"
                    onClick={() => login("Post a project")}
                  >
                    <Plus />
                    Post a project
                  </button>
                </div>
              </div>
              <div className="visual">
                <svg aria-hidden="true" viewBox="0 0 600 420">
                  <path d="M18 286C-9 248 8 207 45 213S79 270 39 259C-12 244 87 118 228 124S594 153 584 265C579 323 509 364 495 330S556 300 566 345" />
                </svg>
                <img
                  src="/folder.webp"
                  alt=""
                  fetchPriority="high"
                  width="1100"
                  height="880"
                />
              </div>
            </div>
          </section>
          <section id="subjects" className="wrap section">
            <h2>Explore by subject</h2>
            <div className="subjects">
              {subjects.map((s, i) => (
                <button
                  key={s}
                  className={"subject c" + i}
                  onClick={() => login("", i)}
                >
                  <Art index={i} />
                  {s}
                </button>
              ))}
            </div>
          </section>
          <section id="process" className="section wrap">
            <div className="row">
              <h2>How it works</h2>
              <div className="switch">
                {["For students", "For clients"].map((t, i) => (
                  <button
                    key={t}
                    aria-pressed={role === i}
                    onClick={() => choose(i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="steps" key={role}>
              {steps.map(([I, t, desc]: any) => (
                <div key={t}>
                  <I />
                  <h3>{t}</h3>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="section wrap faq" id="faq">
            <h2>Frequently asked questions</h2>
            <div>
              {faqs.map(([t, a]) => (
                <details key={t}>
                  <summary>
                    {t}
                    <Plus />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
      )}
      <footer className="wrap row">
        <Logo />
        <span>Payments are simulated. No funds are transferred.</span>
      </footer>
      <dialog
        ref={overlay}
        aria-label="Access Briefly"
        onClick={(e) => {
          if (e.target === overlay.current) overlay.current.close();
        }}
      >
        <div className="panel login">
          <button
            className="close"
            aria-label="Close"
            onClick={() => overlay.current?.close()}
          >
            <X />
          </button>
          {subject >= 0 ? (
            <>
              <Art index={subject} />
              <h2>{subjects[subject]}</h2>
              <section className="info">
                <small>Example project</small>
                <h3>{examples[subject][0]}</h3>
                <p>{examples[subject][1]}</p>
              </section>
              <button
                className="primary"
                onClick={() => login("Find projects")}
              >
                Sign in to see live projects
              </button>
            </>
          ) : (
            <>
              <img src="/favicon.svg" width="40" alt="" />
              <h2>{intent || "Sign in to Briefly"}</h2>
              <p>
                {intent === "Find projects"
                  ? "Sign in with a student account to browse live projects and place bids."
                  : intent === "Post a project"
                    ? "Sign in with a client account to create your brief and set a budget."
                    : "Sign in or create an account to access your workspace."}
              </p>
              <EmailLogin />
              <GoogleButton />
              <a
                className="primary"
                target="_top"
                href={
                  external
                    ? hosted +
                      "/signin-with-chatgpt?return_to=%2F%3Freturn-vercel"
                    : "/signin-with-chatgpt?return_to=/"
                }
              >
                Continue with ChatGPT
              </a>
              <small>Google sign-in is available on the next screen.</small>
              {external && (
                <a className="link" href={hosted + "/"}>
                  {retry
                    ? "Try the direct marketplace"
                    : "Open marketplace directly"}
                </a>
              )}
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}

export default function Page() {
  const [jobs, set] = useState<any[]>([]),
    [me, account] = useState<any>(undefined),
    [guest, logout] = useState(false),
    [problem, error] = useState(false),
    [tab, nav] = useState(0),
    [q, search] = useState(""),
    [cat, category] = useState("All subjects"),
    [sort, order] = useState("Newest"),
    [min, budget] = useState(0),
    [modal, show] = useState(""),
    [id, pick] = useState(0),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false),
    [seen, read] = useState(false);
  const version = useRef(-1),
    dialog = useRef<HTMLDialogElement>(null),
    timer = useRef<any>(0);
  function toast(t: string) {
    tell(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 3600);
  }
  const client = me?.role === "Client";
  async function load() {
    const seq = ++version.current;
    try {
      const r = await requestState({
        credentials: "include",
        cache: "no-store",
      });
      if (seq !== version.current) return;
      if (r.status === 401) {
        if (usingGoogle() || usingMail()) {
          localStorage.removeItem("briefly-provider");
          show("");
        }
        if (external && location.search === "?signed-in") {
          location.replace(hosted + "/");
          return;
        }
        logout(true);
        set([]);
        account(undefined);
        return;
      }
      if (!r.ok) throw Error();
      const x = await r.json();
      if (seq === version.current) {
        if (
          !external &&
          location.origin === hosted &&
          location.search === "?return-vercel"
        ) {
          location.replace(web + "/?signed-in");
          return;
        }
        if (external && location.search === "?signed-in")
          history.replaceState(null, "", "/");
        logout(false);
        account(x.me);
        set(x.jobs);
        error(false);
      }
    } catch {
      if (external && location.search === "?signed-in") {
        location.replace(hosted + "/");
        return;
      }
      if (external && !me) {
        logout(true);
        account(undefined);
        set([]);
      }
      error(true);
    }
  }
  useEffect(() => {
    async function init() {
      if (external && location.search.startsWith("?email-login=")) {
        const link = location.search === "?email-login=link";
        history.replaceState(null, "", "/");
        try {
          const c = await mailClient();
          if (c?.session) {
            if (link) show("profile");
            else localStorage.setItem("briefly-provider", "email");
          }
        } catch {
          toast("Please try email sign-in again.");
        }
      }
      await load();
    }
    init();
    let tick = setInterval(() => {
      if (!document.hidden) load();
    }, 20000);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    if (modal && me) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal, !!me]);
  async function act(action: string, body: any, message: string, close = true) {
    if (busy) return;
    wait(true);
    try {
      const r = await requestState({
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, action }),
      });
      if (!r.ok) {
        alert((await r.json()).error || "Please sign in again.");
        await load();
        return;
      }
      if (close) show("");
      if (action === "post") go(0);
      await load();
      toast(message);
    } catch {
      alert("Connection interrupted. Refresh to check your changes.");
    } finally {
      wait(false);
    }
  }
  function go(i: number) {
    nav(i);
    search("");
    category("All subjects");
    budget(0);
    order("Newest");
    show("");
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  function open(j: any) {
    pick(j.id);
    show("detail");
  }
  const j = jobs.find((x) => x.id === id);
  const tabs = client
    ? ["Assignments", "Bids received", "My projects", "Payments"]
    : ["Discover", "My bids", "My work", "Saved"];
  const titles = client
    ? ["Manage assignments", "Review bids", "My projects", "Payment history"]
    : ["Find assignments", "My bids", "My work", "Saved assignments"];
  const work = jobs
    .filter((x) => [2, 3].includes(x.state))
    .sort((a, b) => a.due - b.due);
  const total = jobs.reduce(
    (a, x) =>
      a + (x.state === 4 ? x.bid : [2, 3].includes(x.state) ? x.bid / 2 : 0),
    0,
  );
  const list = jobs
    .filter(
      (x) =>
        (tab === 0
          ? client || x.state < 2
          : tab === 1
            ? x.state === 1
            : tab === 2
              ? [2, 3, 4].includes(x.state)
              : client
                ? [2, 3, 4].includes(x.state)
                : x.saved) &&
        [x.title, x.desc, subjects[x.cat]]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (cat === "All subjects" || subjects[x.cat] === cat) &&
        x.amount >= min,
    )
    .sort((a, b) =>
      sort === "Newest"
        ? b.time - a.time
        : sort === "Highest budget"
          ? b.amount - a.amount
          : a.due - b.due,
    );
  const mark = (x: any) => (
    <button
      className="mark"
      aria-label={x.saved ? "Remove bookmark" : "Save assignment"}
      onClick={() =>
        act(
          x.saved ? "remove" : "save",
          { id: x.id },
          x.saved ? "Removed from saved" : "Assignment saved",
          false,
        )
      }
    >
      <Bookmark
        size={21}
        color={x.saved ? "#633fea" : "#64748b"}
        fill={x.saved ? "#633fea" : "none"}
      />
    </button>
  );
  function submit(e: any) {
    e.preventDefault();
    let f = Object.fromEntries(new FormData(e.target)) as any;
    if (modal === "filters") {
      category(f.cat);
      budget(+f.min);
      show("");
      return;
    }
    if (modal === "post") {
      let data = {
        ...f,
        title: f.title.trim(),
        cat: +f.cat,
        amount: +f.amount,
        due: +new Date(f.due + "T23:59:59"),
        id: Date.now(),
        time: Date.now(),
        count: 0,
        bid: 0,
        state: 0,
      };
      if (!data.title || !f.desc.trim() || data.due < Date.now())
        return alert("Add a title, description and future deadline.");
      act("post", data, "Assignment posted");
      return;
    }
    if (!j) return;
    if (!client && j.state === 0)
      act("bid", { id, bid: +f.bid, note: f.note }, "Bid submitted");
    if (!client && j.state === 2)
      act("deliver", { id, delivery: f.delivery }, "Work submitted for review");
    if (client && j.state === 3)
      act("approve", { id }, "Approved · Final half recorded");
  }
  if (!me)
    return (
      <Welcome
        joining={me === null && !guest}
        busy={busy}
        retry={problem}
        join={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act("join", Object.fromEntries(f), "Profile created");
        }}
      />
    );
  const filterOn = !!q || cat !== "All subjects" || min > 0;
  const tabIcons = client
    ? [LayoutGrid, Gavel, BriefcaseBusiness, Wallet]
    : [Search, Gavel, BriefcaseBusiness, Bookmark];
  const actionLabel = (x: any) =>
    client
      ? [
          "View brief",
          "Review bids",
          "View progress",
          "Review delivery",
          "View details",
          "View details",
        ][x.state]
      : [
          "Place bid",
          "View bid",
          "Submit work",
          "View delivery",
          "View details",
        ][x.state];
  const empty = filterOn
    ? "No results for these filters"
    : (client
        ? [
            "Post your first project",
            "No proposals yet",
            "No active projects",
            "No payments yet",
          ]
        : [
            "No projects available yet",
            "No bids yet",
            "No work in progress",
            "No saved projects",
          ])[tab];
  return (
    <>
      <header className="workspace" id="top">
        <div className="wrap bar">
          <button className="brand" onClick={() => go(0)}>
            <img src="/favicon.svg" alt="" />
            Briefly
          </button>
          <nav>
            {tabs.map((t, i) => {
              const Icon = tabIcons[i];
              return (
                <button
                  key={t}
                  aria-current={tab === i ? "page" : undefined}
                  className={tab === i ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Icon />
                  <span className="full">{t}</span>
                  <span className="compact">
                    {client
                      ? ["My posts", "Bids", "Projects", "Payments"][i]
                      : t}
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <button
              aria-label="Notifications"
              className={
                "bell " +
                (!seen && jobs.some((x) => x.state > 0 && x.state < 4)
                  ? "dot"
                  : "")
              }
              onClick={() => {
                read(true);
                show("alerts");
              }}
            >
              <Bell size={21} />
            </button>
            <button
              className="role"
              aria-label="Account"
              onClick={() => show("profile")}
            >
              <span className="avatar">
                {me.name
                  .split(/\s+/)
                  .map((s: string) => s[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
              {me.role}
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap desk">
        <section className="hero">
          <div>
            <h1>{titles[tab]}</h1>
            <p>
              {
                (client
                  ? [
                      "Publish a brief and choose a student for your project.",
                      "Compare proposals and choose who to work with.",
                      "Track deliveries and review submitted work.",
                      "These payments are simulated. No money changes hands.",
                    ]
                  : [
                      "Explore projects that match your skills and interests.",
                      "Review your proposals or withdraw a pending bid.",
                      "Track deadlines, submit work and check approvals.",
                      "Return to the projects you bookmarked.",
                    ])[tab]
              }
            </p>
            <div className="search">
              <Search size={21} />
              <input
                aria-label="Search assignments"
                placeholder="Search by title, skill or subject"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {q && (
                <button onClick={() => search("")} aria-label="Clear search">
                  <X size={17} />
                </button>
              )}
            </div>
          </div>
          {client ? (
            <button className="primary" onClick={() => show("post")}>
              <Plus size={18} />
              Post assignment
            </button>
          ) : (
            <img src="/folder.webp" alt="" />
          )}
        </section>
        {problem && (
          <button className="info" onClick={load}>
            Connection interrupted. Try again
          </button>
        )}
        <div className="grid">
          <section id="results">
            <div className="row heading">
              <h2>
                {tab === 0
                  ? client
                    ? "Posted assignments"
                    : "Available assignments"
                  : tabs[tab]}{" "}
                <small aria-live="polite">{list.length}</small>
              </h2>
              <div className="row">
                <button className="filter" onClick={() => show("filters")}>
                  <SlidersHorizontal size={16} />
                  Filters
                </button>
                <div className="sort">
                  <select
                    aria-label="Sort assignments"
                    value={sort}
                    onChange={(e) => order(e.target.value)}
                  >
                    {["Newest", "Highest budget", "Due soon"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </div>
              </div>
            </div>
            {(min > 0 || cat !== "All subjects") && (
              <div className="chips">
                {cat !== "All subjects" && (
                  <button onClick={() => category("All subjects")}>
                    {cat} <X size={14} />
                  </button>
                )}
                {min > 0 && (
                  <button onClick={() => budget(0)}>
                    From {money(min)} <X size={14} />
                  </button>
                )}
              </div>
            )}
            {list.map((x) => (
              <article key={x.id}>
                <div className="row top">
                  <span className={"icon c" + x.cat}>
                    <Art index={x.cat} />
                  </span>
                  <div className="grow">
                    <button className="title" onClick={() => open(x)}>
                      {x.title}
                    </button>
                    <div className="meta">
                      {subjects[x.cat]} <i /> {ago(x.time)}
                    </div>
                  </div>
                  {!client && mark(x)}
                </div>
                <p className="preview">{x.desc}</p>
                <div className="facts">
                  <span>
                    <CalendarDays />
                    Due {date(x.due)}
                  </span>
                  <span>
                    <Users />
                    {x.count} {x.count === 1 ? "bid" : "bids"}
                  </span>
                  <span className="level">{x.level}</span>
                </div>
                <div className="row bottom">
                  <strong>
                    {money(x.bid || x.amount)}{" "}
                    <small>{x.bid ? "bid" : "budget"}</small>
                  </strong>
                  <div className="actions">
                    {x.state > 0 && (
                      <span className={"state step" + x.state}>
                        {client && x.state === 1
                          ? "Bids received"
                          : statuses[x.state]}
                      </span>
                    )}
                    <button className="outline" onClick={() => open(x)}>
                      {actionLabel(x)}
                    </button>
                  </div>
                </div>
              </article>
            ))}
            {!list.length && (
              <article className="empty">
                <Art index={filterOn ? 1 : tab === 3 ? 3 : 5} />
                <h3>{empty}</h3>
                <p>
                  {filterOn
                    ? "Try a different keyword or remove a filter."
                    : client
                      ? [
                          "Describe the work, set a budget and add a deadline.",
                          "New proposals will appear here when students bid.",
                          "Accept a bid to start tracking a project.",
                          "You’ll see a payment record after accepting a bid.",
                        ][tab]
                      : [
                          "New assignments appear here when clients publish them.",
                          "Open a project and send a proposal to get started.",
                          "Projects appear here once a client accepts your bid.",
                          "Tap the bookmark on a project to save it here.",
                        ][tab]}
                </p>
                <button
                  className="outline"
                  onClick={() =>
                    filterOn
                      ? go(tab)
                      : tab
                        ? go(0)
                        : client
                          ? show("post")
                          : load()
                  }
                >
                  {filterOn
                    ? "Clear filters"
                    : tab
                      ? client
                        ? "My assignments"
                        : "Explore projects"
                      : client
                        ? "Create a brief"
                        : "Refresh listings"}
                </button>
              </article>
            )}
          </section>
          <aside>
            <section>
              <h2>My overview</h2>
              {[
                [
                  Gavel,
                  client ? "Bids received" : "Active bids",
                  jobs
                    .filter((x) => x.state === 1)
                    .reduce((n, x) => n + (client ? x.offers.length : 1), 0),
                  1,
                ],
                [BriefcaseBusiness, "Ongoing work", work.length, 2],
                [
                  Wallet,
                  client ? "Simulated paid" : "Simulated earnings",
                  money(total),
                  3,
                ],
              ].map(([I, t, n, k]: any) => (
                <button
                  className="stat"
                  key={t}
                  onClick={() => (k === 3 && !client ? show("wallet") : go(k))}
                >
                  <span className={"mini s" + k}>
                    <I size={18} />
                  </span>
                  {t}
                  <b>{n}</b>
                </button>
              ))}
            </section>
            <section>
              <h2>Upcoming deadlines</h2>
              {work.length ? (
                work.slice(0, 3).map((x) => (
                  <button
                    className="deadline"
                    key={x.id}
                    onClick={() => open(x)}
                  >
                    <span>
                      {date(x.due).split(" ")[1]}
                      <b>{new Date(x.due).getDate()}</b>
                    </span>
                    <div>
                      {x.title}
                      <small>
                        {x.due < Date.now()
                          ? "Overdue"
                          : client && x.state === 1
                            ? "Review bids"
                            : statuses[x.state]}
                      </small>
                    </div>
                  </button>
                ))
              ) : (
                <p>No upcoming deadlines</p>
              )}
              <button className="link" onClick={() => go(2)}>
                View all work
              </button>
            </section>
            <section>
              <h2>Learning resources</h2>
              <a
                href="https://www.skillindiadigital.gov.in/"
                target="_blank"
                rel="noreferrer"
              >
                <BookMarked size={18} />
                Skill India Digital Hub
              </a>
            </section>
          </aside>
        </div>
        <footer>Briefly · Shared marketplace · Payments are simulated</footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === dialog.current) show("");
        }}
      >
        <div className="panel" key={modal}>
          <button aria-label="Close" className="close" onClick={() => show("")}>
            <X />
          </button>
          {modal === "profile" && (
            <>
              <h2>{me.name}</h2>
              <p>{me.role} account</p>
              {!usingMail() &&
                (me.emailLinked ? (
                  <p>Email login linked</p>
                ) : (
                  <EmailLogin link onStart={() => show("")} />
                ))}
              <p>Payments are simulated. No funds are transferred.</p>
              {usingMail() ? (
                <button className="link" onClick={mailLogout}>
                  Sign out
                </button>
              ) : usingGoogle() ? (
                <button className="link" onClick={googleLogout}>
                  Sign out
                </button>
              ) : (
                <>
                  {me.linked ? (
                    <p>Google account linked</p>
                  ) : (
                    <GoogleButton link />
                  )}
                  <a
                    href={api + "/signout-with-chatgpt?return_to=/"}
                    target="_top"
                  >
                    Sign out
                  </a>
                </>
              )}
            </>
          )}
          {modal === "alerts" && (
            <>
              <h2>Notifications</h2>
              {work.concat(jobs.filter((x) => x.state === 1)).map((x) => (
                <button className="stat" key={x.id} onClick={() => open(x)}>
                  {x.title} ·{" "}
                  {x.state === 1 ? "Bid pending" : "Due " + date(x.due)}
                </button>
              ))}
              {!jobs.some((x) => x.state > 0 && x.state < 4) && (
                <p>You're all caught up.</p>
              )}
            </>
          )}
          {modal === "wallet" && (
            <>
              <h2>Earnings · {money(total)}</h2>
              <p>Simulated payments</p>
              {jobs
                .filter((x) => [2, 3, 4].includes(x.state))
                .map((x) => (
                  <button key={x.id} className="stat" onClick={() => open(x)}>
                    {x.title}
                    <b>{money(x.bid * (x.state === 4 ? 1 : 0.5))}</b>
                  </button>
                ))}
            </>
          )}
          <form onSubmit={submit}>
            {modal === "filters" && (
              <>
                <h2>Filters</h2>
                <label>
                  Subject
                  <select name="cat" defaultValue={cat}>
                    {["All subjects", ...subjects].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Minimum budget (₹)
                  <input type="number" min="0" name="min" defaultValue={min} />
                </label>
                <button className="primary">Apply filters</button>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    budget(0);
                    category("All subjects");
                    show("");
                  }}
                >
                  Reset filters
                </button>
              </>
            )}
            {modal === "post" && (
              <>
                <h2>Post assignment</h2>
                <label>
                  Title
                  <input name="title" required maxLength={90} />
                </label>
                <label>
                  Project brief
                  <textarea name="desc" required maxLength={2000} />
                </label>
                <label>
                  Subject
                  <select name="cat">
                    {subjects.map((s, i) => (
                      <option value={i} key={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Level
                  <select name="level">
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </label>
                <label>
                  Budget (₹)
                  <input
                    required
                    type="number"
                    min="1"
                    max="10000000"
                    name="amount"
                  />
                </label>
                <label>
                  Deadline
                  <input
                    min={new Date().toLocaleDateString("sv-SE")}
                    type="date"
                    name="due"
                    required
                  />
                </label>
                <button disabled={busy} className="primary">
                  Post assignment
                </button>
              </>
            )}
            {modal === "detail" && !j && (
              <p>This listing is no longer available.</p>
            )}
            {modal === "detail" && j && (
              <>
                <Art index={j.cat} />
                <h2>{j.title}</h2>
                <p>
                  {subjects[j.cat]} · Due {date(j.due)} · {money(j.amount)}{" "}
                  budget
                </p>
                <p>Posted by {j.author}</p>
                <p>{j.desc}</p>
                {j.worker && <p>Assigned to {j.worker}</p>}
                {j.bid > 0 && (
                  <>
                    <h3>
                      {statuses[j.state]} · {money(j.bid)}
                    </h3>
                    <p>{j.note}</p>
                  </>
                )}
                {j.delivery && (
                  <>
                    <h3>Submitted work</h3>
                    <p>{j.delivery}</p>
                  </>
                )}
                {j.bid > 0 && (
                  <p className="info">
                    Simulated payments
                    <br />
                    {money(j.bid / 2)} upfront ·{" "}
                    {j.state >= 2 ? "Paid" : "Pending"}
                    <br />
                    {money(j.bid / 2)} on approval ·{" "}
                    {j.state === 4 ? "Paid" : "Pending"}
                  </p>
                )}
                {!client &&
                  j.state === 0 &&
                  (j.due < Date.now() ? (
                    <p>Bidding closed</p>
                  ) : (
                    <>
                      <label>
                        Your bid (₹)
                        <input
                          type="number"
                          name="bid"
                          min="1"
                          max={j.amount}
                          defaultValue={j.amount}
                          required
                        />
                      </label>
                      <label>
                        Proposal
                        <textarea
                          name="note"
                          placeholder="How will you approach this project?"
                          required
                          maxLength={1500}
                        />
                      </label>
                      <button disabled={busy} className="primary">
                        Submit bid
                      </button>
                    </>
                  ))}
                {client && j.state === 0 && (
                  <p>Waiting for student proposals.</p>
                )}
                {client && j.state < 2 && (
                  <button
                    type="button"
                    className="link"
                    onClick={() =>
                      confirm("Close this listing to all students?") &&
                      act("close", { id }, "Listing closed")
                    }
                  >
                    Close listing
                  </button>
                )}
                {j.state === 1 &&
                  (client ? (
                    <>
                      {j.offers.map((o: any) => (
                        <section key={o.ref} className="info">
                          <h3>
                            {o.name} · {money(o.price)}
                          </h3>
                          <p>{o.note}</p>
                          {j.due > Date.now() ? (
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  "accept",
                                  { id, ref: o.ref },
                                  "Offer accepted",
                                )
                              }
                            >
                              Accept &amp; simulate {money(o.price / 2)} deposit
                            </button>
                          ) : (
                            "Deadline passed"
                          )}
                        </section>
                      ))}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="outline"
                      onClick={() => act("withdraw", { id }, "Bid withdrawn")}
                    >
                      Withdraw bid
                    </button>
                  ))}
                {!client && j.state === 2 && (
                  <>
                    <label>
                      Delivery notes or work link
                      <textarea name="delivery" required maxLength={3000} />
                    </label>
                    <button className="primary" disabled={busy}>
                      Submit for review
                    </button>
                  </>
                )}
                {client && j.state === 3 && (
                  <button className="primary" disabled={busy}>
                    Approve &amp; simulate final payment
                  </button>
                )}
              </>
            )}
          </form>
        </div>
      </dialog>
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </>
  );
}
