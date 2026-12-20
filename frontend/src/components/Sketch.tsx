export function Sprig() {
  return (
    <svg viewBox="0 0 50 27" aria-hidden="true" fill="currentColor">
      <path d="M48 22Q27 20 9 9" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M18 14Q8 14 2 4Q14 4 18 14 M27 17Q18 12 20 2Q29 7 27 17 M38 21Q30 14 32 7Q40 10 38 21 M35 20Q25 29 17 24Q25 18 35 20 M22 15Q12 23 5 17Q13 14 22 15" />
    </svg>
  )
}
export function Arrow() {
  return (
    <svg
      className="trail"
      viewBox="0 0 220 60"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <path d="M4 35C52 60 127 0 103 6C73 17 128 80 211 25" strokeDasharray="4 6" />
      <path d="M198 25L214 23L208 37" />
    </svg>
  )
}
export function Sketch({ index }: { index: number }) {
  return (
    <div className="sketch" aria-hidden="true">
      <svg
        viewBox="0 0 94 86"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {index === 0 ? (
          <g transform="rotate(-12 45 42)">
            <rect x="24" y="7" width="42" height="72" rx="6" fill="#fff5e6" />
            <rect x="28" y="16" width="34" height="50" rx="2" />
            <path d="M42 11h6m-5 61h4m-16-27q14 3 28 0c-2 17-26 17-28 0Zm4 0c3-6 17-6 21 0M45 40v-2M35 60h20M40 35c-3-4 3-4 0-8m8 7c-3-4 3-5 0-8M11 17l6 5m-10 6 7 2m62 23 7-5m-7 12h8" />
            <circle cx="55" cy="23" r="2" fill="currentColor" />
          </g>
        ) : index === 1 ? (
          <g>
            <path d="M8 44h4m6-8v16m6-25v33m7-26v20m6-34v48m7-39v30m7-20v11m7-23v34m7-22v12m7-17v20m7-15v10m6-5h3" />
            <path
              d="M65 6Q65 17 55 18Q65 18 65 29Q66 19 76 18Q66 17 65 6ZM20 60q0 9-8 9 8 0 8 9 1-9 8-9-7 0-8-9Z"
              fill="#fff8e8"
            />
            <path d="M75 64v9m-4-5h8M21 14v7m-3-4h6" />
          </g>
        ) : (
          <g transform="rotate(6 47 45)">
            <path d="M46 30Q27 18 6 26v45q19-8 40 3 21-11 42-3V26q-23-7-42 4Z" fill="#fff9e9" />
            <path d="M46 30Q31 17 11 20v45q18-4 35 9 16-13 37-9V20q-19-3-37 10v43M18 34q9-1 20 4m-20 4q9-1 20 4m-20 4q8-1 16 3m21 5 17-5M38 14l-4-6m13 5V4m10 10 5-7" />
            <path d="M65 47c-19-9-8-20-1-12 7-13 18-4 1 12Z" fill="currentColor" />
          </g>
        )}
      </svg>
    </div>
  )
}
