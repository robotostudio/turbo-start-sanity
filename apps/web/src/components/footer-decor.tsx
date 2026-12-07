import type { CSSProperties, JSX } from "react";

export function FooterTopBar(): JSX.Element {
  return (
    <div className="w-full shrink-0 bg-background [background-image:radial-gradient(circle,var(--color-zinc-500)_0.8px,transparent_1.3px)] [background-size:6.7px_1.4px] [background-position:top] [background-repeat:repeat-x]">
      <div className="container flex items-center justify-center py-4 sm:grid sm:grid-cols-3 sm:gap-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-[1px] bg-accent-green"
          />
          <p className="font-mono text-sm leading-5 font-light tracking-[0.28px] whitespace-nowrap text-muted-foreground uppercase">
            <span>Engine: </span>
            <span className="text-muted-foreground dark:text-accent-green">
              Turbo Start
            </span>
            <span className="bg-linear-to-r from-transparent to-accent-green bg-clip-text text-transparent">
              {" ///"}
            </span>
          </p>
        </div>
        <div className="hidden items-center justify-center md:flex">
          <p className="font-mono text-sm leading-5 font-light tracking-[0.28px] whitespace-nowrap text-muted-foreground uppercase">
            [ Nitro: Armed ]
          </p>
        </div>
        <div className="hidden items-center justify-end sm:flex">
          <p className="font-mono text-sm leading-5 font-light tracking-[0.28px] whitespace-nowrap text-muted-foreground uppercase">
            [ Ready to Rip ]
          </p>
        </div>
      </div>
    </div>
  );
}

// Six strokes, drawn in the order the mark would be written: T's bar then its
// stem, then each S's top bar followed by the diagonal it runs into. Every
// stroke is quantised to the dot grid so none is cut mid-dot.
const MARK_FRAMES = [
  "M0 0h498v102h-498z",
  "M294 108h6v6h-6zM288 114h12v6h-12zM282 120h18v6h-18zM276 126h24v6h-24zM270 132h30v6h-30zM264 138h36v6h-36zM258 144h42v6h-42zM252 150h48v6h-48zM246 156h54v6h-54zM240 162h60v6h-60zM234 168h66v6h-66zM228 174h72v6h-72zM222 180h78v6h-78zM216 186h84v6h-84zM210 192h90v6h-90zM204 198h96v6h-96zM198 204h102v312h-102z",
  "M666 0h258v6h-258zM660 6h264v6h-264zM654 12h270v6h-270zM648 18h276v6h-276zM642 24h282v12h-282zM636 36h288v6h-288zM630 42h294v6h-294zM624 48h300v6h-300zM618 54h306v12h-306zM612 66h312v6h-312zM606 72h318v6h-318zM600 78h324v6h-324zM594 84h330v6h-330zM588 90h336v12h-336z",
  "M498 108h18v6h-18zM498 114h30v6h-30zM498 120h42v6h-42zM498 126h60v6h-60zM498 132h72v6h-72zM498 138h84v6h-84zM498 144h96v6h-96zM498 150h114v6h-114zM498 156h126v6h-126zM498 162h138v6h-138zM498 168h156v6h-156zM498 174h168v6h-168zM498 180h180v6h-180zM498 186h198v6h-198zM498 192h210v6h-210zM498 198h222v6h-222zM498 204h240v6h-240zM510 210h240v6h-240zM522 216h240v6h-240zM540 222h240v6h-240zM552 228h240v6h-240zM570 234h234v6h-234zM582 240h240v6h-240zM600 246h234v6h-234zM612 252h234v6h-234zM630 258h234v6h-234zM648 264h228v6h-228zM660 270h228v6h-228zM678 276h222v6h-222zM690 282h228v6h-228zM708 288h222v6h-222zM720 294h222v6h-222zM738 300h222v6h-222zM750 306h222v6h-222zM768 312h216v6h-216zM780 318h222v6h-222zM498 324h84v90h-84zM798 324h210v6h-210zM810 330h198v6h-198zM828 336h180v6h-180zM840 342h168v6h-168zM858 348h150v6h-150zM870 354h138v6h-138zM888 360h120v6h-120zM900 366h108v6h-108zM918 372h90v6h-90zM930 378h78v6h-78zM948 384h60v6h-60zM960 390h48v6h-48zM978 396h30v6h-30zM990 402h18v6h-18zM582 414h336v12h-336zM582 426h330v6h-330zM582 432h324v6h-324zM582 438h318v6h-318zM582 444h312v6h-312zM582 450h306v12h-306zM582 462h300v6h-300zM582 468h294v6h-294zM582 474h288v6h-288zM582 480h282v12h-282zM582 492h276v6h-276zM582 498h270v6h-270zM582 504h264v6h-264zM582 510h258v6h-258z",
  "M1092 0h264v6h-264zM1086 6h270v12h-270zM1080 18h276v6h-276zM1074 24h282v6h-282zM1068 30h288v6h-288zM1062 36h294v12h-294zM1056 48h300v6h-300zM1050 54h306v6h-306zM1044 60h312v6h-312zM1038 66h318v6h-318zM1032 72h324v12h-324zM1026 84h330v6h-330zM1020 90h336v6h-336zM1014 96h342v6h-342z",
  "M924 102h6v6h-6zM1356 102h84v90h-84zM924 108h18v6h-18zM924 114h30v6h-30zM924 120h48v6h-48zM924 126h60v6h-60zM924 132h72v6h-72zM924 138h90v6h-90zM924 144h102v6h-102zM924 150h114v6h-114zM924 156h132v6h-132zM924 162h144v6h-144zM924 168h156v6h-156zM924 174h174v6h-174zM924 180h186v6h-186zM924 186h198v6h-198zM924 192h216v6h-216zM924 198h228v6h-228zM924 204h240v6h-240zM936 210h246v6h-246zM954 216h240v6h-240zM966 222h240v6h-240zM984 228h234v6h-234zM996 234h240v6h-240zM1014 240h234v6h-234zM1032 246h228v6h-228zM1044 252h234v6h-234zM1062 258h228v6h-228zM1074 264h228v6h-228zM1092 270h228v6h-228zM1104 276h228v6h-228zM1122 282h222v6h-222zM1134 288h228v6h-228zM1152 294h222v6h-222zM1164 300h222v6h-222zM1182 306h222v6h-222zM1194 312h222v6h-222zM1212 318h216v6h-216zM1224 324h216v6h-216zM1242 330h198v6h-198zM1254 336h186v6h-186zM1272 342h168v6h-168zM1284 348h156v6h-156zM1302 354h138v6h-138zM1314 360h126v6h-126zM1332 366h108v6h-108zM1344 372h96v6h-96zM1362 378h78v6h-78zM1374 384h66v6h-66zM1392 390h48v6h-48zM1404 396h36v6h-36zM1422 402h18v6h-18zM1434 408h6v6h-6zM1008 414h342v6h-342zM1008 420h336v6h-336zM1008 426h330v6h-330zM1008 432h324v12h-324zM1008 444h318v6h-318zM1008 450h312v6h-312zM1008 456h306v6h-306zM1008 462h300v12h-300zM1008 474h294v6h-294zM1008 480h288v6h-288zM1008 486h282v6h-282zM1008 492h276v6h-276zM1008 498h270v12h-270zM1008 510h264v6h-264z",
];

/** Decorative slash motif closing the footer.
 *
 * The geometry is the design's artwork quantised to the 6px dot grid: every
 * kept cell is a whole pitch wide, so shape edges land on cell boundaries and
 * the pattern's dot — centred in each cell — is never sliced by an edge. That's
 * why the diagonals read as steps rather than clean lines. The band's shorter
 * aspect crops the lower half of the motif off. */
export function FooterMark(): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="mt-auto aspect-[1440/516] w-full shrink-0 overflow-hidden text-accent-green-foreground sm:aspect-[1440/320] sm:min-h-0 sm:shrink"
    >
      <svg
        aria-hidden="true"
        className="w-full motion-reduce:[&_path]:animate-none"
        viewBox="0 0 1440 516"
      >
        <defs>
          <pattern
            height="6"
            id="footer-mark-dots"
            patternUnits="userSpaceOnUse"
            width="6"
          >
            <circle cx="3" cy="3" fill="currentColor" r="0.7" />
          </pattern>
        </defs>
        {MARK_FRAMES.map((frame, index) => (
          <path
            className="mark-frame"
            d={frame}
            fill="url(#footer-mark-dots)"
            key={frame.slice(0, 16)}
            // SAFETY: React's CSSProperties has no custom properties; `--frame-index` is a plain number the `.mark-frame` CSS reads.
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React's CSSProperties has no custom properties; `--frame-index` is a plain number the `.mark-frame` CSS reads
            style={{ "--frame-index": index } as CSSProperties}
          />
        ))}
      </svg>
    </div>
  );
}
