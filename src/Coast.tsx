import {memo} from 'react'

// A small coastal woodcut. Reuse silhouettes and paths rather than animating a background.
export const Coast=memo(function Coast(){
  return <svg viewBox="0 0 480 174" aria-hidden="true" className="coast" fill="none">
    <defs>
      <path id="pine" d="M0 0l-3 9 2-1-5 10 3-1-6 12 5-2-7 11 10-1v6h2v-6l10 1-7-11 5 2-6-12 3 1-5-10 2 1Z"/>
      <path id="gull" d="M0 0Q6-2 11 3Q15-3 23-3" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round"/>
      <pattern id="waves" width="97" height="13" patternUnits="userSpaceOnUse"><path d="M0 2h23m6 0h43M60 6h34M13 9h34m5 0h9" stroke="var(--haze)" strokeWidth="1.2"/></pattern>
      <pattern id="cuts" width="6" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0v10" stroke="var(--mist)" strokeWidth="1.3"/></pattern>
    </defs>
    <circle cx="276" cy="79" r="55" fill="var(--sun)"/>
    <path d="M29 121Q75 109 106 91T161 86L213 106Q248 120 285 110L415 122Z" fill="var(--mist)"/>
    <path d="M87 122Q143 114 197 95T266 94L302 102 333 94Q361 89 393 66Q409 55 438 65L477 79 474 123Z" fill="var(--haze)"/>
    <path d="M4 122H456V174H0L42 163 13 158 79 147 26 141 97 132Z" fill="url(#waves)"/>
    <path d="M51 122H364M40 141h77m24-9h52m-5 14h51m-104 8h20m-38 11h93m-9-27h36m-63 16h36m-149-5h18" stroke="var(--sea)" strokeWidth="1.3"/>
    <path d="M142 114L161 87v27Zm22-23 12 23h-12Z" fill="var(--paper)"/>
    <path d="M161 85v30m-23 1h43l-6 5h-31z" stroke="var(--ink)" fill="var(--ink)" strokeWidth="1.2"/>
    <use href="#gull" transform="translate(185 58) rotate(9)"/>
    <use href="#gull" transform="translate(226 40) scale(.66)"/>
    <use href="#gull" transform="translate(225 72) scale(.49)"/>
    <path d="M369 49h40m-11-4h30M84 69h38m-18-5h50" stroke="var(--haze)" strokeWidth="2" strokeLinecap="round"/>
    <g fill="var(--sea)">
    {[354,367,380,390,399,409,421,431,443,452].map((x,i)=><use key={x} href="#pine" transform={'translate('+x+' '+(90-i*3-(i%3)*5)+') scale('+(.47+i*.05)+')'}/>)}
    </g>
    <path d="M202 171l19-12 27-6 11-18 16-3 3-14 29-12 19-4 35 2 53-11 38 15-23 66Z" fill="var(--sea)"/>
    <path d="M218 174l36-17 17-21 12-1 9-15 17-11 26-5-20 19-8 18-23 9-4 8-13 3-8 13Z" fill="url(#cuts)"/>
    <path d="M287 115l29-18 33 1 22 9 48-20 35 15-68 34-64-11Z" fill="var(--pine)"/>
    <path d="M301 109l10-58h20l9 58Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.2"/>
    <path d="M324 53l1 55h14l-9-55Z" fill="var(--haze)"/>
    <path d="M309 67h24l2 12h-28Z" fill="var(--band)"/>
    <path d="M317 110V97q4-6 8 0v13m-6-25h3v6h-3zm0-28h3v6h-3z" fill="var(--ink)"/>
    <path d="M311 52h20l7-6h-34Zm-2-19 12-9 12 9Z" fill="var(--ink)"/>
    <path d="M321 19v7m-9 7v13h18V33Z" stroke="var(--ink)" strokeWidth="2" fill="var(--paper)"/>
    <path d="M305 46v-6h32v6M317 34v12m8-12v12" stroke="var(--ink)" strokeWidth="1.4"/>
    <path d="M342 104V91l8-9 8 9v13Z" fill="var(--paper)"/>
    <path d="M358 104V91h14v13Z" fill="var(--haze)"/>
    <path d="M338 92l11-12h16l11 12h-18l-9-8-7 8Z" fill="var(--ink)"/>
    <path d="M347 96h4v8h-4zm15-2h4v4h-4z" fill="var(--ink)"/>
    <path d="M266 174l19-12 22-3 32-25 26-4 19-17 28-11 28 2 28 25-4 45Z" fill="var(--pine)"/>
    <path d="M301 174l23-15 15-3 20-18 27-9 17-16 48-4 29 20v45Z" fill="var(--ink)"/>
    <g fill="var(--ink)">
    {[ [385,76,.85],[402,62,1.45],[419,39,2.1],[442,65,1.6],[461,87,1.3],[473,102,1.25]].map(([x,y,s])=><use key={x} href="#pine" transform={'translate('+x+' '+y+') scale('+s+')'}/>)}
    </g>
    <path d="M0 174l46-9 23 2 26-8 24 5 11 10Zm146 0 11-6h16l25 6Z" fill="var(--sea)"/>
    <path d="M315 110q18 4 34-2t39 3M250 161l29-9 15-16m17 28 16-9 10-12" stroke="var(--mist)" strokeWidth="1.6"/>
  </svg>
})
