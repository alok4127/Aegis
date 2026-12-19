export function Shield() {
  return (
    <svg className="art" viewBox="0 0 720 260" aria-hidden="true">
      <defs>
        <radialGradient id="halo">
          <stop stopColor="#146cff" stopOpacity=".5"></stop>
          <stop offset=".55" stopColor="#195bd7" stopOpacity=".16"></stop>
          <stop offset="1" stopColor="#155bde" stopOpacity="0"></stop>
        </radialGradient>
        <linearGradient id="rim" x1=".05" y1=".1" x2=".82" y2="1">
          <stop stopColor="#dcf8ff"></stop>
          <stop offset=".22" stopColor="#64beff"></stop>
          <stop offset=".45" stopColor="#2670ff"></stop>
          <stop offset=".8" stopColor="#1a50de"></stop>
          <stop offset="1" stopColor="#64c8ff"></stop>
        </linearGradient>
        <linearGradient id="metal" x1=".05" y1="0" x2=".95" y2=".1">
          <stop stopColor="#1364fe"></stop>
          <stop offset=".08" stopColor="#8ce5ff"></stop>
          <stop offset=".21" stopColor="#286ff6"></stop>
          <stop offset=".5" stopColor="#8de0ff"></stop>
          <stop offset=".53" stopColor="#2767e6"></stop>
          <stop offset=".93" stopColor="#143fd9"></stop>
          <stop offset="1" stopColor="#51affe"></stop>
        </linearGradient>
        <linearGradient id="glass" x1=".5" x2=".5" y2="1">
          <stop stopColor="#1462e5"></stop>
          <stop offset=".65" stopColor="#09359a"></stop>
          <stop offset="1" stopColor="#041d62"></stop>
        </linearGradient>
        <linearGradient id="shine" x1=".1" y1=".1" x2=".6" y2=".98">
          <stop stopColor="#a7edff" stopOpacity=".65"></stop>
          <stop offset=".53" stopColor="#278dff" stopOpacity=".33"></stop>
          <stop offset="1" stopColor="#2e5bff" stopOpacity=".07"></stop>
        </linearGradient>
        <linearGradient id="waves">
          <stop stopColor="#418eff" stopOpacity="0"></stop>
          <stop offset=".28" stopColor="#357efd" stopOpacity=".45"></stop>
          <stop offset=".6" stopColor="#56a6ff" stopOpacity=".9"></stop>
          <stop offset="1" stopColor="#2371fa" stopOpacity="0"></stop>
        </linearGradient>
        <linearGradient id="check" x1="0" y1="0" x2=".35" y2="1">
          <stop stopColor="white"></stop>
          <stop offset=".54" stopColor="#eefbff"></stop>
          <stop offset="1" stopColor="#83ceff"></stop>
        </linearGradient>
        <pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".8" fill="#5aaaff"></circle>
        </pattern>
        <filter id="glow" x="-100%" width="300%" y="-100%" height="300%">
          <feGaussianBlur stdDeviation="5"></feGaussianBlur>
        </filter>
        <mask id="fade">
          <ellipse
            cx="370"
            cy="128"
            rx="340"
            ry="152"
            fill="url(#halo)"
            style={{ maskType: 'alpha' }}
          ></ellipse>
        </mask>
      </defs>
      <ellipse cx="370" cy="128" rx="320" ry="157" fill="url(#halo)"></ellipse>
      <g className="lines">
        <rect width="650" height="250" fill="url(#grid)" mask="url(#fade)" opacity=".7"></rect>
        <path
          d="M0 103 C145 30,210 265,377 133 S570 38,730 93"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.55"
          fill="none"
        ></path>
        <path
          d="M0 109 C145 39,210 259,377 133.8 S570 43,730 99"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.536"
          fill="none"
        ></path>
        <path
          d="M0 115 C145 48,210 253,377 134.6 S570 48,730 105"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.522"
          fill="none"
        ></path>
        <path
          d="M0 121 C145 57,210 247,377 135.4 S570 53,730 111"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.508"
          fill="none"
        ></path>
        <path
          d="M0 127 C145 66,210 241,377 136.2 S570 58,730 117"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.49400000000000005"
          fill="none"
        ></path>
        <path
          d="M0 133 C145 75,210 235,377 137 S570 63,730 123"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.48000000000000004"
          fill="none"
        ></path>
        <path
          d="M0 139 C145 84,210 229,377 137.8 S570 68,730 129"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.466"
          fill="none"
        ></path>
        <path
          d="M0 145 C145 93,210 223,377 138.6 S570 73,730 135"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.45200000000000007"
          fill="none"
        ></path>
        <path
          d="M0 151 C145 102,210 217,377 139.4 S570 78,730 141"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.43800000000000006"
          fill="none"
        ></path>
        <path
          d="M0 157 C145 111,210 211,377 140.2 S570 83,730 147"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.42400000000000004"
          fill="none"
        ></path>
        <path
          d="M0 163 C145 120,210 205,377 141 S570 88,730 153"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.41000000000000003"
          fill="none"
        ></path>
        <path
          d="M0 169 C145 129,210 199,377 141.8 S570 93,730 159"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.396"
          fill="none"
        ></path>
        <path
          d="M0 175 C145 138,210 193,377 142.6 S570 98,730 165"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.382"
          fill="none"
        ></path>
        <path
          d="M0 181 C145 147,210 187,377 143.4 S570 103,730 171"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.36800000000000005"
          fill="none"
        ></path>
        <path
          d="M0 187 C145 156,210 181,377 144.2 S570 108,730 177"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.35400000000000004"
          fill="none"
        ></path>
        <path
          d="M0 193 C145 165,210 175,377 145 S570 113,730 183"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.3400000000000001"
          fill="none"
        ></path>
        <path
          d="M0 199 C145 174,210 169,377 145.8 S570 118,730 189"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.32600000000000007"
          fill="none"
        ></path>
        <path
          d="M0 205 C145 183,210 163,377 146.6 S570 123,730 195"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.31200000000000006"
          fill="none"
        ></path>
        <path
          d="M0 211 C145 192,210 157,377 147.4 S570 128,730 201"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.29800000000000004"
          fill="none"
        ></path>
        <path
          d="M0 217 C145 201,210 151,377 148.2 S570 133,730 207"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.28400000000000003"
          fill="none"
        ></path>
        <path
          d="M0 223 C145 210,210 145,377 149 S570 138,730 213"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.27"
          fill="none"
        ></path>
        <path
          d="M0 229 C145 219,210 139,377 149.8 S570 143,730 219"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.25600000000000006"
          fill="none"
        ></path>
        <path
          d="M0 235 C145 228,210 133,377 150.6 S570 148,730 225"
          stroke="url(#waves)"
          strokeWidth=".75"
          opacity="0.24200000000000005"
          fill="none"
        ></path>
        <ellipse
          cx="370"
          cy="126"
          rx="110"
          ry="98"
          transform="rotate(-14 370 126)"
          fill="none"
          stroke="url(#waves)"
          strokeWidth=".8"
          strokeDasharray=""
          opacity="0.78"
        ></ellipse>
        <ellipse
          cx="370"
          cy="126"
          rx="143"
          ry="105"
          transform="rotate(14 370 126)"
          fill="none"
          stroke="url(#waves)"
          strokeWidth=".8"
          strokeDasharray=""
          opacity="0.67"
        ></ellipse>
        <ellipse
          cx="370"
          cy="126"
          rx="176"
          ry="112"
          transform="rotate(-14 370 126)"
          fill="none"
          stroke="url(#waves)"
          strokeWidth=".8"
          strokeDasharray="3 5"
          opacity="0.56"
        ></ellipse>
        <ellipse
          cx="370"
          cy="126"
          rx="209"
          ry="119"
          transform="rotate(14 370 126)"
          fill="none"
          stroke="url(#waves)"
          strokeWidth=".8"
          strokeDasharray=""
          opacity="0.45"
        ></ellipse>
        <g>
          <circle cx="259" cy="58" r="7.800000000000001" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="259" cy="58" r="3" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="458" cy="50" r="5.2" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="458" cy="50" r="2" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="494" cy="180" r="8.84" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="494" cy="180" r="3.4" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="230" cy="147" r="5.2" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="230" cy="147" r="2" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="523" cy="99" r="5.720000000000001" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="523" cy="99" r="2.2" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="161" cy="78" r="4.680000000000001" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="161" cy="78" r="1.8" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="289" cy="198" r="5.2" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="289" cy="198" r="2" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="424" cy="194" r="3.9000000000000004" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="424" cy="194" r="1.5" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="552" cy="159" r="4.16" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="552" cy="159" r="1.6" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="304" cy="24" r="3.6399999999999997" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="304" cy="24" r="1.4" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="337" cy="215" r="3.3800000000000003" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="337" cy="215" r="1.3" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="479" cy="76" r="3.9000000000000004" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="479" cy="76" r="1.5" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
        <g>
          <circle cx="191" cy="178" r="4.16" fill="#2381ff" filter="url(#glow)"></circle>
          <circle cx="191" cy="178" r="1.6" fill="#88d7ff" stroke="#479aff" strokeWidth="1.2"></circle>
        </g>
      </g>
      <g transform="translate(370 124)">
        <ellipse
          cx="0"
          cy="91"
          rx="50"
          ry="3.5"
          filter="url(#glow)"
          fill="#3687ff"
          opacity=".7"
        ></ellipse>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          fill="#1759ff"
          stroke="#0f68ff"
          strokeWidth="12"
          filter="url(#glow)"
          opacity=".7"
        ></path>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          transform="translate(0 4)"
          fill="#1449e0"
          stroke="#529bff"
          strokeWidth="2"
        ></path>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          stroke="url(#rim)"
          strokeWidth="3"
          fill="url(#metal)"
          strokeLinejoin="round"
        ></path>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          transform="scale(.945)"
          fill="url(#glass)"
          stroke="#113694"
          strokeWidth="2.7"
        ></path>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          transform="scale(.89)"
          fill="none"
          stroke="url(#rim)"
          strokeWidth="2"
        ></path>
        <path
          d="M0 -80 C29 -65 48 -61 70 -56 L68 -5 Q66 52 0 84 Q-66 52 -68 -5 L-70 -56 C-48 -61 -29 -65 0 -80Z"
          transform="scale(.82)"
          fill="none"
          stroke="#479fff"
          opacity=".65"
        ></path>
        <path d="M0 -72 C-25 -59 -49 -55 -64 -51 L-61 -5 Q-59 46 0 76Z" fill="url(#shine)"></path>
        <path
          d="M0 -72 Q39 -55 64 -51 L63 -36 Q-6 -28 -54 24 Q-62 8 -62 -6 L-64 -51Q-29 -58 0 -72"
          fill="url(#shine)"
          opacity=".55"
        ></path>
        <path
          d="M-31 -3 -10 18 32 -24"
          fill="none"
          stroke="#509cff"
          strokeWidth="17"
          filter="url(#glow)"
        ></path>
        <path
          d="M-31 0 -10 21 32 -21"
          fill="none"
          stroke="#1059c5"
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        ></path>
        <path
          d="M-31 -4 -10 17 32 -25"
          fill="none"
          stroke="url(#check)"
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        ></path>
      </g>
    </svg>
  )
}
