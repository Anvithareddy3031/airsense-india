// English / Hindi / Telugu. Page text is written in English; this module swaps each text
// node for its translation (and back), including text the app adds later.
// Machine-assisted translation: a native speaker should review it before official use.

const KEY = 'as-lang';
export const LANGS = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు' };
let lang = localStorage.getItem(KEY) || 'en';
if (!LANGS[lang]) lang = 'en';
export const getLang = () => lang;

const BAND = {
  hi: { good: 'अच्छा', satisfactory: 'संतोषजनक', moderate: 'मध्यम', poor: 'खराब', 'very poor': 'बहुत खराब', severe: 'गंभीर' },
  te: { good: 'మంచిది', satisfactory: 'సంతృప్తికరం', moderate: 'మధ్యస్థం', poor: 'పేలవం', 'very poor': 'చాలా పేలవం', severe: 'తీవ్రం' },
};
const b = (l, s) => BAND[l][s.toLowerCase()] || s;

// [English, Hindi, Telugu]
const ROWS = [
  ['Loading forecasts…', 'पूर्वानुमान लोड हो रहे हैं…', 'అంచనాలు లోడ్ అవుతున్నాయి…'],
  ['Skip to main content', 'मुख्य सामग्री पर जाएँ', 'ప్రధాన విషయానికి వెళ్లండి'],
  ['Air Quality Forecast Portal · Research prototype, not an official Government service', 'वायु गुणवत्ता पूर्वानुमान पोर्टल · शोध प्रोटोटाइप, आधिकारिक सरकारी सेवा नहीं', 'వాయు నాణ్యత అంచనా పోర్టల్ · పరిశోధన నమూనా, అధికారిక ప్రభుత్వ సేవ కాదు'],
  ['PM2.5 Air Quality Forecasting & Early Warning System', 'PM2.5 वायु गुणवत्ता पूर्वानुमान एवं पूर्व चेतावनी प्रणाली', 'PM2.5 వాయు నాణ్యత అంచనా & ముందస్తు హెచ్చరిక వ్యవస్థ'],
  ['Home', 'मुख्य पृष्ठ', 'హోమ్'],
  ['City forecast', 'शहर का पूर्वानुमान', 'నగర అంచనా'],
  ["Officials' dashboard", 'अधिकारियों का डैशबोर्ड', 'అధికారుల డాష్‌బోర్డ్'],
  ['Compare', 'तुलना', 'పోల్చండి'],
  ['Insights', 'विश्लेषण', 'విశ్లేషణ'],
  ['Method & data', 'पद्धति और डेटा', 'పద్ధతి & డేటా'],
  ['Search city', 'शहर खोजें', 'నగరం వెతకండి'],
  ['↑ ↓ to move · Enter to open · Esc to close', '↑ ↓ चलें · Enter खोलें · Esc बंद करें', '↑ ↓ కదలండి · Enter తెరవండి · Esc మూసివేయండి'],
  ['National air quality outlook · 30 cities', 'राष्ट्रीय वायु गुणवत्ता परिदृश्य · 30 शहर', 'జాతీయ వాయు నాణ్యత దృశ్యం · 30 నగరాలు'],
  ['Know your air 3 days ahead', 'अपनी हवा को 3 दिन पहले जानें', 'మీ గాలిని 3 రోజుల ముందే తెలుసుకోండి'],
  ['Hourly PM2.5 forecasts for the next 72 hours, health advice for citizens and a risk dashboard for officials. The forecasting model learned from', 'अगले 72 घंटों के लिए हर घंटे का PM2.5 पूर्वानुमान, नागरिकों के लिए स्वास्थ्य सलाह और अधिकारियों के लिए जोखिम डैशबोर्ड। मॉडल ने सीखा है', 'రాబోయే 72 గంటలకు గంటవారీ PM2.5 అంచనాలు, పౌరులకు ఆరోగ్య సలహా, అధికారులకు ప్రమాద డాష్‌బోర్డ్. ఈ మోడల్ నేర్చుకున్నది'],
  ['hours of past air-quality and weather data.', 'घंटों के पिछले वायु गुणवत्ता और मौसम डेटा से।', 'గంటల గత వాయు నాణ్యత, వాతావరణ డేటా నుండి.'],
  ['Check your city', 'अपना शहर देखें', 'మీ నగరం చూడండి'],
  ['hourly forecast with a likely range', 'संभावित सीमा के साथ घंटेवार पूर्वानुमान', 'సంభావ్య పరిధితో గంటవారీ అంచనా'],
  ['major cities across India', 'भारत के प्रमुख शहर', 'భారతదేశంలోని ప్రధాన నగరాలు'],
  ['CPCB health bands with advice', 'सलाह सहित CPCB स्वास्थ्य श्रेणियाँ', 'సలహాతో CPCB ఆరోగ్య శ్రేణులు'],
  ['Live map', 'लाइव मानचित्र', 'లైవ్ మ్యాప్'],
  ['Pillar height and colour show PM2.5. The shading between cities is estimated from the nearest cities. Select a city, or press ▶ to replay the last 4 months.', 'स्तंभ की ऊँचाई और रंग PM2.5 दिखाते हैं। शहरों के बीच की छाया पास के शहरों से अनुमानित है। कोई शहर चुनें, या पिछले 4 महीने दोबारा देखने के लिए ▶ दबाएँ।', 'స్తంభం ఎత్తు, రంగు PM2.5ను చూపిస్తాయి. నగరాల మధ్య రంగు దగ్గరి నగరాల నుండి అంచనా. ఒక నగరాన్ని ఎంచుకోండి, లేదా గత 4 నెలలు మళ్లీ చూడటానికి ▶ నొక్కండి.'],
  ['Dirtiest air right now', 'अभी सबसे प्रदूषित हवा', 'ఇప్పుడు అత్యంత కలుషిత గాలి'],
  ['Tiny dust in the air (PM2.5). Lower is better.', 'हवा में बारीक धूल (PM2.5)। कम होना बेहतर है।', 'గాలిలో సూక్ష్మ ధూళి (PM2.5). తక్కువ ఉంటే మంచిది.'],
  ['Map layer', 'मानचित्र परत', 'మ్యాప్ పొర'],
  ['Pollution', 'प्रदूषण', 'కాలుష్యం'],
  ['Terrain', 'भू-भाग', 'భూభాగం'],
  ['Wind', 'हवा', 'గాలి'],
  ['Good 0–30', 'अच्छा 0–30', 'మంచిది 0–30'],
  ['Satisfactory 31–60', 'संतोषजनक 31–60', 'సంతృప్తికరం 31–60'],
  ['Moderate 61–90', 'मध्यम 61–90', 'మధ్యస్థం 61–90'],
  ['Poor 91–120', 'खराब 91–120', 'పేలవం 91–120'],
  ['Very poor 121–250', 'बहुत खराब 121–250', 'చాలా పేలవం 121–250'],
  ['Severe 250+', 'गंभीर 250+', 'తీవ్రం 250+'],
  ['National snapshot', 'राष्ट्रीय झलक', 'జాతీయ చిత్రం'],
  ["India's air at a glance", 'एक नज़र में भारत की हवा', 'ఒక చూపులో భారత గాలి'],
  ['cities above the safe limit (last 24 h)', 'शहर सुरक्षित सीमा से ऊपर (पिछले 24 घंटे)', 'నగరాలు సురక్షిత పరిమితి కంటే ఎక్కువ (గత 24 గం)'],
  ['expected above the limit in the next 24 h', 'अगले 24 घंटों में सीमा से ऊपर होने की आशंका', 'రాబోయే 24 గంటల్లో పరిమితి దాటే అవకాశం'],
  ['Rankings', 'रैंकिंग', 'ర్యాంకింగ్‌లు'],
  ["Who's breathing what", 'कौन कैसी हवा में साँस ले रहा है', 'ఎవరు ఎలాంటి గాలి పీలుస్తున్నారు'],
  ['Right now, and what the AI expects over the next 24 hours.', 'अभी की स्थिति, और अगले 24 घंटों के लिए AI का अनुमान।', 'ఇప్పటి పరిస్థితి, రాబోయే 24 గంటలకు AI అంచనా.'],
  ['Most polluted now', 'अभी सबसे प्रदूषित', 'ఇప్పుడు అత్యంత కలుషితం'],
  ['Cleanest now', 'अभी सबसे साफ़', 'ఇప్పుడు అత్యంత శుభ్రం'],
  ['Biggest change expected', 'सबसे बड़ा अपेक्षित बदलाव', 'అతిపెద్ద అంచనా మార్పు'],
  ['next 24 h', 'अगले 24 घंटे', 'రాబోయే 24 గం'],
  ['How it works', 'यह कैसे काम करता है', 'ఇది ఎలా పనిచేస్తుంది'],
  ['Three steps, no jargon', 'तीन आसान चरण', 'మూడు సులభమైన దశలు'],
  ['It watches the air', 'यह हवा पर नज़र रखता है', 'ఇది గాలిని గమనిస్తుంది'],
  ['Every hour, for every city: how much dust and smoke is in the air, plus wind, rain, heat and humidity.', 'हर घंटे, हर शहर के लिए: हवा में कितनी धूल और धुआँ है, साथ ही हवा, बारिश, गर्मी और नमी।', 'ప్రతి గంట, ప్రతి నగరానికి: గాలిలో ఎంత ధూళి, పొగ ఉంది, అలాగే గాలి, వర్షం, వేడి, తేమ.'],
  ['It learned the patterns', 'इसने पैटर्न सीखे', 'ఇది నమూనాలు నేర్చుకుంది'],
  ['We showed the AI almost 4 years of this history, so it learned things like “calm winter nights trap smoke” and “rain washes dust away”.', 'हमने AI को लगभग 4 साल का इतिहास दिखाया, ताकि वह सीखे कि “सर्दियों की शांत रातें धुआँ रोक लेती हैं” और “बारिश धूल धो देती है”।', 'AIకి దాదాపు 4 సంవత్సరాల చరిత్ర చూపించాం, కాబట్టి అది “ప్రశాంతమైన చలికాలపు రాత్రులు పొగను బంధిస్తాయి”, “వర్షం ధూళిని కడిగేస్తుంది” వంటివి నేర్చుకుంది.'],
  ['It predicts the next 3 days', 'यह अगले 3 दिनों का अनुमान लगाता है', 'ఇది రాబోయే 3 రోజులను అంచనా వేస్తుంది'],
  ['From the past week, it predicts the next 72 hours, says how sure it is, and warns if the air may turn unhealthy.', 'पिछले सप्ताह के आधार पर यह अगले 72 घंटों का अनुमान लगाता है, बताता है कि वह कितना निश्चित है, और हवा अस्वस्थ होने पर चेतावनी देता है।', 'గత వారం ఆధారంగా రాబోయే 72 గంటలను అంచనా వేస్తుంది, ఎంత ఖచ్చితమో చెబుతుంది, గాలి హానికరంగా మారితే హెచ్చరిస్తుంది.'],
  ['What is PM2.5?', 'PM2.5 क्या है?', 'PM2.5 అంటే ఏమిటి?'],
  ['Dust, smoke and soot so tiny (30 times thinner than a hair) that it slips deep into the lungs and blood. It is the pollutant that most harms health. The number is how many micrograms float in one cubic metre of air.', 'इतनी बारीक धूल, धुआँ और कालिख (बाल से 30 गुना पतली) कि यह फेफड़ों और खून में गहराई तक पहुँच जाती है। यह स्वास्थ्य को सबसे अधिक नुकसान पहुँचाने वाला प्रदूषक है। संख्या बताती है कि एक घन मीटर हवा में कितने माइक्रोग्राम हैं।', 'ఊపిరితిత్తులు, రక్తంలోకి లోతుగా చేరేంత సూక్ష్మమైన ధూళి, పొగ, మసి (వెంట్రుక కంటే 30 రెట్లు సన్నగా). ఆరోగ్యానికి అత్యంత హాని చేసే కాలుష్యం ఇదే. ఒక ఘనపు మీటరు గాలిలో ఎన్ని మైక్రోగ్రాములు ఉన్నాయో ఈ సంఖ్య చెబుతుంది.'],
  ["India's safe limit is 60 for a 24-hour average.", 'भारत की सुरक्षित सीमा 24 घंटे के औसत के लिए 60 है।', '24 గంటల సగటుకు భారతదేశ సురక్షిత పరిమితి 60.'],
  ['Good', 'अच्छा', 'మంచిది'],
  ['Satisfactory', 'संतोषजनक', 'సంతృప్తికరం'],
  ['Moderate', 'मध्यम', 'మధ్యస్థం'],
  ['Poor', 'खराब', 'పేలవం'],
  ['Very poor', 'बहुत खराब', 'చాలా పేలవం'],
  ['Severe', 'गंभीर', 'తీవ్రం'],
  ['good', 'अच्छा', 'మంచిది'], ['satisfactory', 'संतोषजनक', 'సంతృప్తికరం'], ['moderate', 'मध्यम', 'మధ్యస్థం'],
  ['poor', 'खराब', 'పేలవం'], ['very poor', 'बहुत खराब', 'చాలా పేలవం'], ['severe', 'गंभीर', 'తీవ్రం'],
  ['Great day to be outside.', 'बाहर जाने के लिए बढ़िया दिन।', 'బయటకు వెళ్లడానికి చక్కని రోజు.'],
  ['Fine for most people. If you have asthma, take it a little easy.', 'ज़्यादातर लोगों के लिए ठीक। दमा हो तो थोड़ा संभलकर रहें।', 'చాలా మందికి సరే. ఆస్తమా ఉంటే కొంచెం జాగ్రత్తగా ఉండండి.'],
  ['Children, older people and anyone with asthma or heart trouble should cut down long outdoor exercise.', 'बच्चे, बुज़ुर्ग और दमा या दिल के रोगी बाहर लंबा व्यायाम कम करें।', 'పిల్లలు, వృద్ధులు, ఆస్తమా లేదా గుండె సమస్యలు ఉన్నవారు బయట ఎక్కువసేపు వ్యాయామం తగ్గించాలి.'],
  ['Everyone should cut down long outdoor exercise. Consider a mask outside.', 'सभी लोग बाहर लंबा व्यायाम कम करें। बाहर मास्क पहनने पर विचार करें।', 'అందరూ బయట ఎక్కువసేపు వ్యాయామం తగ్గించాలి. బయట మాస్క్ వాడండి.'],
  ['Avoid outdoor exercise, keep windows shut, wear an N95 mask outside.', 'बाहर व्यायाम न करें, खिड़कियाँ बंद रखें, बाहर N95 मास्क पहनें।', 'బయట వ్యాయామం చేయకండి, కిటికీలు మూసి ఉంచండి, బయట N95 మాస్క్ ధరించండి.'],
  ['Stay indoors if you can. Wear an N95 mask outside and use an air purifier.', 'हो सके तो घर के अंदर रहें। बाहर N95 मास्क पहनें और एयर प्यूरीफ़ायर चलाएँ।', 'వీలైతే ఇంట్లోనే ఉండండి. బయట N95 మాస్క్ ధరించండి, ఎయిర్ ప్యూరిఫైయర్ వాడండి.'],
  ['Explore', 'देखें', 'అన్వేషించండి'],
  ['Built for citizens and officials', 'नागरिकों और अधिकारियों के लिए', 'పౌరులు, అధికారుల కోసం'],
  ["Your city's next 72 hours, health advice, the best time to go outside, and why the AI thinks so.", 'आपके शहर के अगले 72 घंटे, स्वास्थ्य सलाह, बाहर जाने का सबसे अच्छा समय, और AI ऐसा क्यों सोचता है।', 'మీ నగరంలో రాబోయే 72 గంటలు, ఆరోగ్య సలహా, బయటకు వెళ్లడానికి ఉత్తమ సమయం, AI ఎందుకు అలా అనుకుంటుందో.'],
  ['Open →', 'खोलें →', 'తెరవండి →'],
  ['All 30 cities ranked by risk, with a downloadable table and a printable daily bulletin.', 'सभी 30 शहर जोखिम के अनुसार, डाउनलोड होने वाली तालिका और प्रिंट होने वाले दैनिक बुलेटिन के साथ।', 'మొత్తం 30 నగరాలు ప్రమాదం ప్రకారం, డౌన్‌లోడ్ పట్టిక, ముద్రించగల రోజువారీ బులెటిన్‌తో.'],
  ['Compare cities', 'शहरों की तुलना', 'నగరాలను పోల్చండి'],
  ['Put up to three cities side by side to see which will be cleaner.', 'तीन शहर तक साथ रखकर देखें कि कौन ज़्यादा साफ़ रहेगा।', 'ఏది శుభ్రంగా ఉంటుందో చూడటానికి మూడు నగరాల వరకు పక్కపక్కన పెట్టండి.'],
  ['Which cities share pollution patterns, every day since 2023, and the strangest days.', 'किन शहरों का प्रदूषण पैटर्न मिलता है, 2023 से हर दिन, और सबसे असामान्य दिन।', 'ఏ నగరాల కాలుష్య నమూనాలు ఒకేలా ఉన్నాయి, 2023 నుండి ప్రతి రోజు, అసాధారణ రోజులు.'],
  ['How it was built, how fairly it was tested, and its limits.', 'यह कैसे बना, कितनी निष्पक्षता से परखा गया, और इसकी सीमाएँ।', 'ఇది ఎలా నిర్మించబడింది, ఎంత న్యాయంగా పరీక్షించబడింది, దాని పరిమితులు.'],
  ['What will the air be like?', 'हवा कैसी रहेगी?', 'గాలి ఎలా ఉంటుంది?'],
  ['Choose a city to see its air for the next 3 days, what to do about it, and why the AI expects it.', 'कोई शहर चुनें और अगले 3 दिनों की हवा, क्या करें, और AI ऐसा क्यों मानता है, देखें।', 'ఒక నగరాన్ని ఎంచుకుని రాబోయే 3 రోజుల గాలి, ఏమి చేయాలి, AI ఎందుకు అలా అంచనా వేసిందో చూడండి.'],
  ['City', 'शहर', 'నగరం'],
  ['Forecast made at', 'पूर्वानुमान का समय', 'అంచనా సమయం'],
  ['−1 day', '−1 दिन', '−1 రోజు'], ['+1 day', '+1 दिन', '+1 రోజు'], ['−1 h', '−1 घंटा', '−1 గం'], ['+1 h', '+1 घंटा', '+1 గం'],
  ['Latest', 'नवीनतम', 'తాజా'],
  ['Tip: step back in time to test the AI. It only sees the past, so you can compare its forecast with what really happened.', 'सुझाव: AI को परखने के लिए समय में पीछे जाएँ। यह केवल अतीत देखता है, इसलिए आप इसके पूर्वानुमान की तुलना असल में हुई घटना से कर सकते हैं।', 'చిట్కా: AIని పరీక్షించడానికి వెనక్కి వెళ్లండి. అది గతాన్ని మాత్రమే చూస్తుంది, కాబట్టి దాని అంచనాను నిజంగా జరిగిన దానితో పోల్చవచ్చు.'],
  ['Hourly forecast', 'घंटेवार पूर्वानुमान', 'గంటవారీ అంచనా'],
  ['next 24 hours', 'अगले 24 घंटे', 'రాబోయే 24 గంటలు'],
  ['Pollutants', 'प्रदूषक', 'కాలుష్య కారకాలు'],
  ['last 48 hours', 'पिछले 48 घंटे', 'గత 48 గంటలు'],
  ['Weather', 'मौसम', 'వాతావరణం'],
  ['Weather matters: calm wind, cold nights and high humidity trap pollution near the ground; wind and rain clear it.', 'मौसम मायने रखता है: धीमी हवा, ठंडी रातें और ज़्यादा नमी प्रदूषण को ज़मीन के पास रोकती हैं; हवा और बारिश इसे साफ़ करती हैं।', 'వాతావరణం ముఖ్యం: మందమైన గాలి, చల్లని రాత్రులు, అధిక తేమ కాలుష్యాన్ని నేల దగ్గర బంధిస్తాయి; గాలి, వర్షం దాన్ని తొలగిస్తాయి.'],
  ['The next 3 days, hour by hour', 'अगले 3 दिन, घंटे-दर-घंटे', 'రాబోయే 3 రోజులు, గంట గంటకు'],
  ['Will the air turn unhealthy?', 'क्या हवा अस्वस्थ होगी?', 'గాలి హానికరంగా మారుతుందా?'],
  ["chance the next 24 hours average above India's safe limit", 'संभावना कि अगले 24 घंटों का औसत भारत की सुरक्षित सीमा से ऊपर हो', 'రాబోయే 24 గంటల సగటు భారత సురక్షిత పరిమితిని దాటే అవకాశం'],
  ['now', 'अभी', 'ఇప్పుడు'],
  ['next 24 h (avg)', 'अगले 24 घंटे (औसत)', 'రాబోయే 24 గం (సగటు)'],
  ['how far off it was', 'यह कितना चूका', 'ఎంత తేడా వచ్చింది'],
  ['known after 3 days', '3 दिन बाद पता चलेगा', '3 రోజుల తర్వాత తెలుస్తుంది'],
  ['Why does the AI think so?', 'AI ऐसा क्यों सोचता है?', 'AI ఎందుకు అలా అనుకుంటుంది?'],
  ['What pushed this forecast up (red) or down (blue).', 'किस चीज़ ने पूर्वानुमान को ऊपर (लाल) या नीचे (नीला) किया।', 'ఈ అంచనాను ఏది పెంచింది (ఎరుపు) లేదా తగ్గించింది (నీలం).'],
  ['Scenario simulator', 'परिदृश्य सिम्युलेटर', 'సన్నివేశ సిమ్యులేటర్'],
  ['Change the last 24 hours of weather and watch the forecast respond. This shows what the AI learned from the past, not a guaranteed effect.', 'पिछले 24 घंटों का मौसम बदलें और देखें पूर्वानुमान कैसे बदलता है। यह दिखाता है कि AI ने अतीत से क्या सीखा, कोई पक्का असर नहीं।', 'గత 24 గంటల వాతావరణాన్ని మార్చి అంచనా ఎలా స్పందిస్తుందో చూడండి. AI గతం నుండి నేర్చుకున్నది చూపిస్తుంది, ఖచ్చితమైన ప్రభావం కాదు.'],
  ['Wind strength', 'हवा की गति', 'గాలి వేగం'],
  ['Extra rain (mm each hour)', 'अतिरिक्त बारिश (मिमी प्रति घंटा)', 'అదనపు వర్షం (గంటకు మి.మీ)'],
  ['More or less pollution today', 'आज ज़्यादा या कम प्रदूषण', 'ఈరోజు ఎక్కువ లేదా తక్కువ కాలుష్యం'],
  ['Warmer or colder (°C)', 'ज़्यादा गर्म या ठंडा (°C)', 'వెచ్చగా లేదా చల్లగా (°C)'],
  ['Reset', 'रीसेट', 'రీసెట్'],
  ['as it was', 'जैसा था', 'ఉన్నట్లే'], ['none', 'कोई नहीं', 'ఏమీ లేదు'],
  ['Move a slider to see how the forecast changes.', 'पूर्वानुमान में बदलाव देखने के लिए स्लाइडर हिलाएँ।', 'అంచనా ఎలా మారుతుందో చూడటానికి స్లైడర్‌ను కదపండి.'],
  ['Yes, probably', 'हाँ, शायद', 'అవును, బహుశా'],
  ['Maybe. It could go either way', 'हो सकता है। दोनों संभव हैं', 'కావచ్చు. ఏదైనా జరగవచ్చు'],
  ['Probably not', 'शायद नहीं', 'బహుశా కాదు'],
  ['Past (what the AI saw)', 'अतीत (जो AI ने देखा)', 'గతం (AI చూసింది)'],
  ['AI forecast', 'AI पूर्वानुमान', 'AI అంచనా'],
  ['What really happened', 'असल में क्या हुआ', 'నిజంగా జరిగింది'],
  ['Your “what if”', 'आपका “अगर ऐसा हो”', 'మీ “ఒకవేళ”'],
  ['Likely range', 'संभावित सीमा', 'సంభావ్య పరిధి'],
  ['Dust level (PM2.5)', 'धूल का स्तर (PM2.5)', 'ధూళి స్థాయి (PM2.5)'],
  ['safe limit 60', 'सुरक्षित सीमा 60', 'సురక్షిత పరిమితి 60'],
  ['Dust in the past week', 'पिछले सप्ताह की धूल', 'గత వారం ధూళి'],
  ['Other gases and smoke', 'अन्य गैसें और धुआँ', 'ఇతర వాయువులు, పొగ'],
  ['Heat, rain and humidity', 'गर्मी, बारिश और नमी', 'వేడి, వర్షం, తేమ'],
  ['Time of day and season', 'दिन का समय और मौसम', 'రోజు సమయం, ఋతువు'],
  ["This city's usual pattern", 'इस शहर का सामान्य पैटर्न', 'ఈ నగరపు సాధారణ నమూనా'],
  ['dust in the past week', 'पिछले सप्ताह की धूल', 'గత వారం ధూళి'],
  ['other gases and smoke', 'अन्य गैसें और धुआँ', 'ఇతర వాయువులు, పొగ'],
  ['heat, rain and humidity', 'गर्मी, बारिश और नमी', 'వేడి, వర్షం, తేమ'],
  ['time of day and season', 'दिन का समय और मौसम', 'రోజు సమయం, ఋతువు'],
  ["this city's usual pattern", 'इस शहर का सामान्य पैटर्न', 'ఈ నగరపు సాధారణ నమూనా'],
  ['wind', 'हवा', 'గాలి'],
  ['Biggest reason:', 'सबसे बड़ा कारण:', 'ముఖ్య కారణం:'],
  ['is making the air dirtier.', '— हवा को ज़्यादा प्रदूषित कर रहा है।', '— గాలిని మరింత కలుషితం చేస్తోంది.'],
  ['is keeping the air cleaner.', '— हवा को साफ़ रख रहा है।', '— గాలిని శుభ్రంగా ఉంచుతోంది.'],
  ['Next 24 hours', 'अगले 24 घंटे', 'రాబోయే 24 గంటలు'],
  ['Day 2', 'दूसरा दिन', '2వ రోజు'], ['Day 3', 'तीसरा दिन', '3వ రోజు'],
  ['Best time to go outside', 'बाहर जाने का सबसे अच्छा समय', 'బయటకు వెళ్లడానికి ఉత్తమ సమయం'],
  ['Cleanest 2 hours in daylight:', 'दिन के सबसे साफ़ 2 घंटे:', 'పగటిలో అత్యంత శుభ్రమైన 2 గంటలు:'],
  ['cigarettes a day', 'सिगरेट प्रतिदिन', 'సిగరెట్లు రోజుకు'],
  ['cigarette a day', 'सिगरेट प्रतिदिन', 'సిగరెట్ రోజుకు'],
  ['Breathing the next 24 hours of air is roughly like smoking this many, by the Berkeley Earth rule of thumb (22 µg/m³ for a day ≈ 1 cigarette).', 'अगले 24 घंटे यह हवा साँस में लेना लगभग इतनी सिगरेट पीने जैसा है (Berkeley Earth का अनुमान: एक दिन 22 µg/m³ ≈ 1 सिगरेट)।', 'రాబోయే 24 గంటలు ఈ గాలి పీల్చడం దాదాపు ఇన్ని సిగరెట్లు తాగడంతో సమానం (Berkeley Earth అంచనా: ఒక రోజు 22 µg/m³ ≈ 1 సిగరెట్).'],
  ['PM2.5', 'PM2.5', 'PM2.5'],
  ['Fine dust and smoke', 'बारीक धूल और धुआँ', 'సూక్ష్మ ధూళి, పొగ'],
  ['Coarse dust', 'मोटी धूल', 'ముతక ధూళి'],
  ['Traffic fumes', 'वाहनों का धुआँ', 'వాహనాల పొగ'],
  ['Ozone (sunlight + fumes)', 'ओज़ोन (धूप + धुआँ)', 'ఓజోన్ (ఎండ + పొగ)'],
  ['Industry and coal', 'उद्योग और कोयला', 'పరిశ్రమలు, బొగ్గు'],
  ['Burning fuel', 'जलता ईंधन', 'మండే ఇంధనం'],
  ['Temperature', 'तापमान', 'ఉష్ణోగ్రత'], ['Air at 2 m', '2 मी. पर हवा', '2 మీ. ఎత్తులో గాలి'],
  ['Humidity', 'नमी', 'తేమ'], ['Moisture in air', 'हवा में नमी', 'గాలిలో తేమ'],
  ['Speed and direction', 'गति और दिशा', 'వేగం, దిశ'],
  ['Rain', 'बारिश', 'వర్షం'], ['Each hour', 'प्रति घंटा', 'ప్రతి గంట'],
  ['Pressure', 'दबाव', 'పీడనం'], ['Surface', 'सतह', 'ఉపరితలం'],
  ['min', 'न्यूनतम', 'కనిష్ఠ'], ['max', 'अधिकतम', 'గరిష్ఠ'],
  ['Where should action come first?', 'कार्रवाई पहले कहाँ होनी चाहिए?', 'ముందుగా ఎక్కడ చర్య తీసుకోవాలి?'],
  ['Every city\'s outlook for the next 3 days, ranked by the chance its air goes above the safe limit. Use it to prioritise health advisories and check the forecast against what happened.', 'हर शहर का अगले 3 दिनों का परिदृश्य, सुरक्षित सीमा पार होने की संभावना के क्रम में। स्वास्थ्य परामर्श की प्राथमिकता तय करने और पूर्वानुमान को असल से मिलाने के लिए इसका उपयोग करें।', 'ప్రతి నగరపు రాబోయే 3 రోజుల దృశ్యం, సురక్షిత పరిమితి దాటే అవకాశం ప్రకారం. ఆరోగ్య సూచనల ప్రాధాన్యం నిర్ణయించడానికి, అంచనాను వాస్తవంతో పోల్చడానికి వాడండి.'],
  ['Forecast issued at', 'पूर्वानुमान जारी', 'అంచనా జారీ సమయం'],
  ['All cities', 'सभी शहर', 'అన్ని నగరాలు'],
  ['At risk (≥ 66%)', 'जोखिम में (≥ 66%)', 'ప్రమాదంలో (≥ 66%)'],
  ['Watch (33–66%)', 'निगरानी (33–66%)', 'గమనించండి (33–66%)'],
  ['Download CSV', 'CSV डाउनलोड करें', 'CSV డౌన్‌లోడ్'],
  ['Print daily bulletin', 'दैनिक बुलेटिन प्रिंट करें', 'రోజువారీ బులెటిన్ ముద్రించండి'],
  ['Values are PM2.5 in µg/m³ (24-hour averages). “Chance unsafe” is the AI\'s probability that the next 24-hour average exceeds 60. Click a column to sort, or a city to open its forecast.', 'मान µg/m³ में PM2.5 हैं (24 घंटे का औसत)। “असुरक्षित की संभावना” AI का अनुमान है कि अगले 24 घंटे का औसत 60 से ऊपर होगा। क्रमबद्ध करने के लिए कॉलम पर, पूर्वानुमान देखने के लिए शहर पर क्लिक करें।', 'విలువలు µg/m³లో PM2.5 (24 గంటల సగటు). “ప్రమాద అవకాశం” అంటే రాబోయే 24 గంటల సగటు 60 దాటే AI సంభావ్యత. క్రమబద్ధీకరించడానికి కాలమ్‌ను, అంచనా చూడటానికి నగరాన్ని నొక్కండి.'],
  ['Last 24 h', 'पिछले 24 घंटे', 'గత 24 గం'], ['Next 24 h', 'अगले 24 घंटे', 'రాబోయే 24 గం'],
  ['Chance unsafe', 'असुरक्षित की संभावना', 'ప్రమాద అవకాశం'], ['Trend', 'रुझान', 'ధోరణి'],
  ['Cleanest daylight hours', 'दिन के सबसे साफ़ घंटे', 'పగటి శుభ్రమైన గంటలు'],
  ['Actual next 24 h', 'वास्तविक अगले 24 घंटे', 'వాస్తవ రాబోయే 24 గం'],
  ['Day 2 / Day 3', 'दिन 2 / दिन 3', '2వ / 3వ రోజు'],
  ['worse', 'बदतर', 'అధ్వాన్నం'], ['better', 'बेहतर', 'మెరుగు'], ['steady', 'स्थिर', 'స్థిరం'],
  ['not yet known', 'अभी पता नहीं', 'ఇంకా తెలియదు'],
  ['Which city will breathe easier?', 'किस शहर की हवा बेहतर रहेगी?', 'ఏ నగరం గాలి మెరుగ్గా ఉంటుంది?'],
  ['Pick up to three cities. Forecasts are made at the same moment so they can be compared fairly.', 'तीन शहर तक चुनें। सभी पूर्वानुमान एक ही समय के हैं ताकि तुलना निष्पक्ष हो।', 'మూడు నగరాల వరకు ఎంచుకోండి. న్యాయమైన పోలిక కోసం అన్ని అంచనాలు ఒకే సమయానివి.'],
  ['Forecast side by side', 'पूर्वानुमान साथ-साथ', 'అంచనాలు పక్కపక్కన'],
  ['Best time outside', 'बाहर जाने का सही समय', 'బయటకు ఉత్తమ సమయం'],
  ['Cigarette equivalent', 'सिगरेट के बराबर', 'సిగరెట్‌కు సమానం'],
  ['Cleanest', 'सबसे साफ़', 'అత్యంత శుభ్రం'],
  ['Similar cities', 'मिलते-जुलते शहर', 'ఒకేలాంటి నగరాలు'],
  ['Which cities breathe alike?', 'किन शहरों की हवा एक जैसी है?', 'ఏ నగరాల గాలి ఒకేలా ఉంటుంది?'],
  ['The AI grouped cities whose pollution rises and falls in the same way through the day and the year. Dots close together are look-alikes. Tap one.', 'AI ने उन शहरों को समूहित किया जिनका प्रदूषण दिन और साल भर एक जैसे घटता-बढ़ता है। पास-पास के बिंदु मिलते-जुलते शहर हैं। किसी पर टैप करें।', 'రోజంతా, సంవత్సరమంతా కాలుష్యం ఒకేలా పెరిగి తగ్గే నగరాలను AI సమూహపరిచింది. దగ్గరగా ఉన్న చుక్కలు ఒకేలాంటివి. ఒకదాన్ని నొక్కండి.'],
  ['Each small box is one day, coloured by how clean the air was. Notice the red winters.', 'हर छोटा खाना एक दिन है, रंग बताता है कि हवा कितनी साफ़ थी। लाल सर्दियों पर ध्यान दें।', 'ప్రతి చిన్న పెట్టె ఒక రోజు, గాలి ఎంత శుభ్రంగా ఉందో రంగు చెబుతుంది. ఎర్రటి చలికాలాలు గమనించండి.'],
  ['Unusual days', 'असामान्य दिन', 'అసాధారణ రోజులు'],
  ['Days that surprised the AI', 'वे दिन जिन्होंने AI को चौंकाया', 'AIని ఆశ్చర్యపరిచిన రోజులు'],
  ['A separate AI learned what a normal day looks like. These days looked nothing like normal, which can point to events such as festivals, dust storms or crop burning. Tap one to open that city.', 'एक अलग AI ने सीखा कि सामान्य दिन कैसा होता है। ये दिन बिल्कुल अलग थे, जो त्योहार, धूल भरी आँधी या पराली जलाने जैसी घटनाओं की ओर इशारा कर सकते हैं। उस शहर को खोलने के लिए टैप करें।', 'సాధారణ రోజు ఎలా ఉంటుందో మరో AI నేర్చుకుంది. ఈ రోజులు అలా లేవు, ఇవి పండుగలు, దుమ్ము తుఫానులు లేదా పంట వ్యర్థాల దహనం వంటి సంఘటనలను సూచించవచ్చు. ఆ నగరాన్ని తెరవడానికి నొక్కండి.'],
  ['How AirSense was built', 'AirSense कैसे बना', 'AirSense ఎలా నిర్మించబడింది'],
  ['Collect', 'संग्रह', 'సేకరణ'], ['Describe', 'विवरण', 'వివరణ'], ['Learn', 'सीखना', 'నేర్చుకోవడం'], ['Check', 'जाँच', 'తనిఖీ'], ['Deliver', 'प्रस्तुति', 'అందజేత'],
  ['Can you trust it?', 'क्या इस पर भरोसा किया जा सकता है?', 'దీన్ని నమ్మవచ్చా?'],
  ['We tested it fairly', 'हमने इसे निष्पक्ष रूप से परखा', 'మేము దీన్ని న్యాయంగా పరీక్షించాం'],
  ['Who forecasts best?', 'सबसे अच्छा पूर्वानुमान किसका?', 'ఎవరు ఉత్తమంగా అంచనా వేస్తారు?'],
  ['Average mistake (lower is better), compared with simple guesses and other AI methods.', 'औसत गलती (कम बेहतर), सरल अनुमानों और अन्य AI विधियों की तुलना में।', 'సగటు తప్పు (తక్కువ మంచిది), సాధారణ అంచనాలు, ఇతర AI పద్ధతులతో పోలిస్తే.'],
  ['1 hour ahead', '1 घंटा आगे', '1 గంట ముందు'], ['6 hours ahead', '6 घंटे आगे', '6 గంటలు ముందు'],
  ['1 day ahead', '1 दिन आगे', '1 రోజు ముందు'], ['2 days ahead', '2 दिन आगे', '2 రోజులు ముందు'], ['3 days ahead', '3 दिन आगे', '3 రోజులు ముందు'],
  ['The further ahead, the harder', 'जितना आगे, उतना कठिन', 'ఎంత ముందుకు అంటే అంత కష్టం'],
  ['Average mistake as the AI looks further into the future.', 'AI जितना आगे देखता है, औसत गलती उतनी।', 'AI భవిష్యత్తులోకి ఎంత ముందు చూస్తే సగటు తప్పు అంత.'],
  ['Report card', 'रिपोर्ट कार्ड', 'రిపోర్ట్ కార్డ్'],
  ['For experts: the technical numbers', 'विशेषज्ञों के लिए: तकनीकी आँकड़े', 'నిపుణుల కోసం: సాంకేతిక సంఖ్యలు'],
  ['Limits', 'सीमाएँ', 'పరిమితులు'],
  ['Data sources', 'डेटा स्रोत', 'డేటా మూలాలు'],
  ['Built with', 'किससे बना', 'దేనితో నిర్మించబడింది'],
  ['Data', 'डेटा', 'డేటా'],
  ['Please note', 'कृपया ध्यान दें', 'దయచేసి గమనించండి'],
  ['Research prototype using atmospheric-model data, not CPCB station readings. It supports, and does not replace, official CPCB and IMD advisories.', 'यह वायुमंडलीय मॉडल डेटा पर आधारित शोध प्रोटोटाइप है, CPCB स्टेशन रीडिंग नहीं। यह आधिकारिक CPCB और IMD परामर्शों का सहायक है, उनका विकल्प नहीं।', 'ఇది వాతావరణ మోడల్ డేటాపై ఆధారపడిన పరిశోధన నమూనా, CPCB స్టేషన్ రీడింగ్‌లు కాదు. ఇది అధికారిక CPCB, IMD సూచనలకు సహాయకం, వాటికి ప్రత్యామ్నాయం కాదు.'],
  ['AI forecasts of PM2.5 air pollution for 30 Indian cities, 72 hours ahead, with health advice for citizens and a dashboard for officials.', '30 भारतीय शहरों के लिए 72 घंटे आगे का AI PM2.5 पूर्वानुमान, नागरिकों के लिए स्वास्थ्य सलाह और अधिकारियों के लिए डैशबोर्ड।', '30 భారతీయ నగరాలకు 72 గంటల ముందు AI PM2.5 అంచనాలు, పౌరులకు ఆరోగ్య సలహా, అధికారులకు డాష్‌బోర్డ్.'],
  ['Models run entirely in your browser · Press', 'मॉडल पूरी तरह आपके ब्राउज़र में चलते हैं · खोजने के लिए', 'మోడల్‌లు పూర్తిగా మీ బ్రౌజర్‌లోనే నడుస్తాయి · వెతకడానికి'],
  ['to search', 'दबाएँ', 'నొక్కండి'],
  ['Our AI (the one on this site)', 'हमारा AI (इस साइट वाला)', 'మా AI (ఈ సైట్‌లోది)'],
  ['Memory-based AI', 'मेमोरी-आधारित AI', 'జ్ఞాపకశక్తి ఆధారిత AI'],
  ['Decision-tree AI', 'डिसीज़न-ट्री AI', 'డెసిషన్-ట్రీ AI'],
  ['Simple formula', 'सरल सूत्र', 'సాధారణ సూత్రం'],
  ['Guess: stays the same', 'अनुमान: वैसा ही रहेगा', 'అంచనా: అలాగే ఉంటుంది'],
  ['Guess: same as yesterday', 'अनुमान: कल जैसा', 'అంచనా: నిన్నటిలాగే'],
  ['CPCB AQI bands', 'CPCB AQI श्रेणियाँ', 'CPCB AQI శ్రేణులు'],
  ['fine dust', 'बारीक धूल', 'సూక్ష్మ ధూళి'], ['coarse dust', 'मोटी धूल', 'ముతక ధూళి'], ['ozone', 'ओज़ोन', 'ఓజోన్'],
  ['traffic fumes (NO₂)', 'वाहनों का धुआँ (NO₂)', 'వాహనాల పొగ (NO₂)'], ['industrial smoke (SO₂)', 'औद्योगिक धुआँ (SO₂)', 'పారిశ్రామిక పొగ (SO₂)'], ['carbon monoxide', 'कार्बन मोनोऑक्साइड', 'కార్బన్ మోనాక్సైడ్'],
  ['High', 'उच्च', 'అధికం'], ['Watch', 'निगरानी', 'గమనించండి'], ['Low', 'कम', 'తక్కువ'],
  ['Hourly PM2.5, PM10, NO₂, O₃, SO₂, CO and six weather variables for 30 cities since January 2023.', 'जनवरी 2023 से 30 शहरों के लिए घंटेवार PM2.5, PM10, NO₂, O₃, SO₂, CO और छह मौसम चर।', 'జనవరి 2023 నుండి 30 నగరాలకు గంటవారీ PM2.5, PM10, NO₂, O₃, SO₂, CO, ఆరు వాతావరణ అంశాలు.'],
  ['62 features per hour: the past week of PM2.5, other pollutants, wind, heat, humidity, rain, pressure, time of day and season.', 'हर घंटे 62 विशेषताएँ: पिछले सप्ताह का PM2.5, अन्य प्रदूषक, हवा, गर्मी, नमी, बारिश, दबाव, दिन का समय और मौसम।', 'గంటకు 62 లక్షణాలు: గత వారం PM2.5, ఇతర కాలుష్య కారకాలు, గాలి, వేడి, తేమ, వర్షం, పీడనం, రోజు సమయం, ఋతువు.'],
  ['A neural network predicts all 72 hours at once, with a likely range. A second network estimates the chance of unsafe air.', 'एक न्यूरल नेटवर्क संभावित सीमा के साथ सभी 72 घंटों का एक साथ अनुमान लगाता है। दूसरा नेटवर्क असुरक्षित हवा की संभावना आँकता है।', 'ఒక న్యూరల్ నెట్‌వర్క్ సంభావ్య పరిధితో మొత్తం 72 గంటలను ఒకేసారి అంచనా వేస్తుంది. రెండో నెట్‌వర్క్ హానికర గాలి అవకాశాన్ని లెక్కిస్తుంది.'],
  ['Scored on a full year it never saw, against five other methods. The range is calibrated so it is honest about uncertainty.', 'एक पूरे अनदेखे साल पर पाँच अन्य विधियों के मुकाबले जाँचा गया। सीमा को इस तरह कैलिब्रेट किया गया है कि वह अनिश्चितता के बारे में ईमानदार रहे।', 'ఎప్పుడూ చూడని పూర్తి సంవత్సరంపై ఐదు ఇతర పద్ధతులతో పోల్చి పరీక్షించబడింది. అనిశ్చితి గురించి నిజాయితీగా ఉండేలా పరిధి సరిచేయబడింది.'],
  ['Every model runs inside the web browser: no server, no cost, works for anyone with a link.', 'हर मॉडल वेब ब्राउज़र में चलता है: कोई सर्वर नहीं, कोई खर्च नहीं, लिंक वाले किसी के लिए भी काम करता है।', 'ప్రతి మోడల్ వెబ్ బ్రౌజర్‌లోనే నడుస్తుంది: సర్వర్ లేదు, ఖర్చు లేదు, లింక్ ఉన్న ఎవరికైనా పనిచేస్తుంది.'],
  ['its typical mistake one day ahead (on a scale where 60 is the safe limit)', 'एक दिन आगे इसकी सामान्य गलती (जहाँ 60 सुरक्षित सीमा है)', 'ఒక రోజు ముందు దాని సాధారణ తప్పు (60 సురక్షిత పరిమితి అయిన స్కేల్‌పై)'],
  ['smaller mistakes than just guessing “tomorrow = today”', '“कल = आज” मानने से कम गलतियाँ', '“రేపు = ఈరోజు” అని ఊహించడం కంటే తక్కువ తప్పులు'],
  ['score at telling unhealthy days from healthy ones in advance', 'अस्वस्थ और स्वस्थ दिनों को पहले से पहचानने का स्कोर', 'హానికర, ఆరోగ్యకర రోజులను ముందే గుర్తించే స్కోరు'],
  ['of the time the real value landed inside its “likely range”', 'बार असली मान इसकी “संभावित सीमा” के भीतर रहा', 'సార్లు అసలు విలువ దాని “సంభావ్య పరిధి”లో ఉంది'],
  ['Calibration of the alert: on the dashed line, “70%” happens 70% of the time.', 'चेतावनी का कैलिब्रेशन: बिंदीदार रेखा पर, “70%” वास्तव में 70% बार होता है।', 'హెచ్చరిక సరిచేత: చుక్కల గీతపై “70%” నిజంగా 70% సార్లు జరుగుతుంది.'],
  ['Air-quality values come from the CAMS atmospheric model (Copernicus), not from CPCB ground stations. Local readings can differ.', 'वायु गुणवत्ता के मान CAMS वायुमंडलीय मॉडल (Copernicus) से हैं, CPCB भू-स्टेशनों से नहीं। स्थानीय रीडिंग अलग हो सकती है।', 'వాయు నాణ్యత విలువలు CAMS వాతావరణ మోడల్ (Copernicus) నుండి, CPCB స్టేషన్ల నుండి కాదు. స్థానిక రీడింగ్‌లు భిన్నంగా ఉండవచ్చు.'],
  ['No weather forecast is used, so sudden storms or dust events can be missed.', 'मौसम पूर्वानुमान का उपयोग नहीं होता, इसलिए अचानक तूफ़ान या धूल भरी आँधी छूट सकती है।', 'వాతావరణ అంచనా వాడలేదు, కాబట్టి ఆకస్మిక తుఫానులు లేదా దుమ్ము సంఘటనలు తప్పిపోవచ్చు.'],
  ['The site updates daily with the most recent 4 months of data. It is not a minute-by-minute live feed. Connecting it to live CPCB data is the next step.', 'साइट रोज़ाना पिछले 4 महीनों के ताज़ा डेटा से अपडेट होती है। यह मिनट-दर-मिनट लाइव फ़ीड नहीं है। लाइव CPCB डेटा से जोड़ना अगला कदम है।', 'సైట్ ప్రతిరోజూ గత 4 నెలల తాజా డేటాతో నవీకరించబడుతుంది. ఇది నిమిష నిమిషానికి లైవ్ ఫీడ్ కాదు. లైవ్ CPCB డేటాతో అనుసంధానం తదుపరి దశ.'],
  ['It supports decisions; it does not replace official CPCB or IMD alerts.', 'यह निर्णयों में मदद करता है; आधिकारिक CPCB या IMD चेतावनियों का विकल्प नहीं है।', 'ఇది నిర్ణయాలకు సహాయపడుతుంది; అధికారిక CPCB లేదా IMD హెచ్చరికలకు ప్రత్యామ్నాయం కాదు.'],
  ['Air quality: CAMS global atmospheric composition forecasts and reanalysis, via Open-Meteo (CC BY 4.0).', 'वायु गुणवत्ता: CAMS वैश्विक वायुमंडलीय संरचना पूर्वानुमान और पुनर्विश्लेषण, Open-Meteo के माध्यम से (CC BY 4.0)।', 'వాయు నాణ్యత: CAMS ప్రపంచ వాతావరణ కూర్పు అంచనాలు, పునర్విశ్లేషణ, Open-Meteo ద్వారా (CC BY 4.0).'],
  ['Weather: ERA5 reanalysis (ECMWF), via Open-Meteo.', 'मौसम: ERA5 पुनर्विश्लेषण (ECMWF), Open-Meteo के माध्यम से।', 'వాతావరణం: ERA5 పునర్విశ్లేషణ (ECMWF), Open-Meteo ద్వారా.'],
  ['Terrain: Open-Meteo elevation API.', 'भू-भाग: Open-Meteo ऊँचाई API।', 'భూభాగం: Open-Meteo ఎత్తు API.'],
  ['Health bands: CPCB National Air Quality Index breakpoints for PM2.5.', 'स्वास्थ्य श्रेणियाँ: PM2.5 के लिए CPCB राष्ट्रीय वायु गुणवत्ता सूचकांक सीमाएँ।', 'ఆరోగ్య శ్రేణులు: PM2.5 కోసం CPCB జాతీయ వాయు నాణ్యత సూచిక పరిమితులు.'],
  ['Cigarette equivalent: Berkeley Earth (Muller & Muller, 2015).', 'सिगरेट के बराबर: Berkeley Earth (Muller & Muller, 2015)।', 'సిగరెట్‌కు సమానం: Berkeley Earth (Muller & Muller, 2015).'],
  ['Python, PyTorch and scikit-learn for training.', 'प्रशिक्षण के लिए Python, PyTorch और scikit-learn।', 'శిక్షణకు Python, PyTorch, scikit-learn.'],
  ['Plain JavaScript and three.js for the browser app. No server needed.', 'ब्राउज़र ऐप के लिए JavaScript और three.js। सर्वर की ज़रूरत नहीं।', 'బ్రౌజర్ యాప్‌కు JavaScript, three.js. సర్వర్ అవసరం లేదు.'],
  ['A parity test checks the browser gives the same numbers as Python.', 'एक परीक्षण जाँचता है कि ब्राउज़र और Python एक जैसे परिणाम देते हैं।', 'బ్రౌజర్, Python ఒకే సంఖ్యలు ఇస్తాయని ఒక పరీక్ష తనిఖీ చేస్తుంది.'],
  ['Source code and instructions:', 'स्रोत कोड और निर्देश:', 'సోర్స్ కోడ్, సూచనలు:'],
  ['Average mistake', 'औसत गलती', 'సగటు తప్పు'],
  ['Share this forecast', 'यह पूर्वानुमान साझा करें', 'ఈ అంచనాను షేర్ చేయండి'],
  ['Install app', 'ऐप इंस्टॉल करें', 'యాప్ ఇన్‌స్టాల్ చేయండి'],
  ['Link copied', 'लिंक कॉपी हुआ', 'లింక్ కాపీ అయింది'],
  ['Language', 'भाषा', 'భాష'],
  ['Page', 'पृष्ठ', 'పేజీ'],
  ['Text size', 'अक्षर का आकार', 'అక్షర పరిమాణం'],
  ["Listen", "सुनें", "వినండి"],
  ["Stop", "रोकें", "ఆపండి"],
  ["This device has no voice for this language", "इस डिवाइस में इस भाषा की आवाज़ नहीं है", "ఈ పరికరంలో ఈ భాష స్వరం లేదు"],
  ["What should I do?", "मुझे क्या करना चाहिए?", "నేను ఏమి చేయాలి?"],
  ["General guidance for the next 24 hours. If you have a health condition, follow your doctor's advice.", "अगले 24 घंटों के लिए सामान्य सलाह। कोई बीमारी हो तो अपने डॉक्टर की सलाह मानें।", "రాబోయే 24 గంటలకు సాధారణ సలహా. ఆరోగ్య సమస్య ఉంటే మీ వైద్యుని సలహా పాటించండి."],
  ["Children", "बच्चे", "పిల్లలు"],
  ["Older people", "बुज़ुर्ग", "వృద్ధులు"],
  ["Asthma or heart trouble", "दमा या दिल के रोगी", "ఆస్తమా లేదా గుండె సమస్య"],
  ["Outdoor workers", "बाहर काम करने वाले", "బయట పనిచేసేవారు"],
  ["Outdoor play and sports are fine.", "बाहर खेलना-कूदना ठीक है।", "బయట ఆటలు ఆడవచ్చు."],
  ["Keep outdoor play short. Choose the cleanest hours.", "बाहर कम समय खेलें। सबसे साफ़ घंटे चुनें।", "బయట తక్కువసేపు ఆడండి. శుభ్రమైన గంటలు ఎంచుకోండి."],
  ["Keep play and sports indoors.", "खेलकूद घर के अंदर करें।", "ఆటలు ఇంటి లోపలే ఆడండి."],
  ["A normal walk outside is fine.", "बाहर सामान्य सैर ठीक है।", "బయట మామూలుగా నడవవచ్చు."],
  ["Take shorter, slower walks in the cleanest hours.", "सबसे साफ़ घंटों में छोटी और धीमी सैर करें।", "శుభ్రమైన గంటల్లో కొద్దిసేపు, నెమ్మదిగా నడవండి."],
  ["Stay indoors and keep windows shut.", "घर के अंदर रहें और खिड़कियाँ बंद रखें।", "ఇంట్లోనే ఉండి కిటికీలు మూసి ఉంచండి."],
  ["Usually fine. Keep your medicine with you.", "आमतौर पर ठीक है। अपनी दवा साथ रखें।", "సాధారణంగా పర్వాలేదు. మీ మందు దగ్గర ఉంచుకోండి."],
  ["Avoid hard effort outside. Keep your medicine with you.", "बाहर भारी मेहनत न करें। अपनी दवा साथ रखें।", "బయట ఎక్కువ శ్రమ చేయకండి. మీ మందు దగ్గర ఉంచుకోండి."],
  ["Stay indoors. See a doctor if breathing gets harder.", "घर के अंदर रहें। साँस लेने में दिक्कत बढ़े तो डॉक्टर को दिखाएँ।", "ఇంట్లోనే ఉండండి. శ్వాస కష్టమైతే వైద్యుడిని సంప్రదించండి."],
  ["Normal work is fine.", "सामान्य काम ठीक है।", "మామూలుగా పని చేయవచ్చు."],
  ["Take more breaks, and wear an N95 mask near traffic or dust.", "ज़्यादा विराम लें, और यातायात या धूल के पास N95 मास्क पहनें।", "ఎక్కువ విరామాలు తీసుకోండి, ట్రాఫిక్ లేదా దుమ్ము దగ్గర N95 మాస్క్ ధరించండి."],
  ["Wear an N95 mask. Move heavy work to the cleanest hours.", "N95 मास्क पहनें। भारी काम सबसे साफ़ घंटों में करें।", "N95 మాస్క్ ధరించండి. భారీ పనులు శుభ్రమైన గంటల్లో చేయండి."],
  ["How good were the last 30 days?", "पिछले 30 दिन पूर्वानुमान कितना सही रहा?", "గత 30 రోజుల అంచనాలు ఎంత సరిగ్గా ఉన్నాయి?"],
  ["For each day, the AI forecast the next 24 hours using only what was known then. Here is how that compares with what followed.", "हर दिन के लिए AI ने केवल उस समय तक की जानकारी से अगले 24 घंटों का अनुमान लगाया। यहाँ देखें कि असल में क्या हुआ।", "ప్రతి రోజుకు, అప్పటివరకు తెలిసిన సమాచారంతో మాత్రమే AI రాబోయే 24 గంటలను అంచనా వేసింది. తర్వాత నిజంగా జరిగిన దానితో పోలిక ఇది."],
  ["average mistake", "औसत गलती", "సగటు తప్పు"],
  ["mistake if you guess “same as today”", "“आज जैसा” मानने पर गलती", "“ఈరోజులాగే” అని ఊహిస్తే తప్పు"],
  ["days with the right health level", "दिन सही स्वास्थ्य श्रेणी", "రోజులు సరైన ఆరోగ్య శ్రేణి"],
  ["unsafe days warned in advance", "असुरक्षित दिनों की पहले से चेतावनी", "ప్రమాదకర రోజులకు ముందే హెచ్చరిక"],
  ["unsafe days in this period", "इस अवधि में असुरक्षित दिन", "ఈ కాలంలో ప్రమాదకర రోజులు"],
  ["false alarms", "गलत चेतावनियाँ", "తప్పుడు హెచ్చరికలు"],
  ["Can the warnings be trusted? Last 30 days, all cities", "क्या चेतावनियों पर भरोसा किया जा सकता है? पिछले 30 दिन, सभी शहर", "హెచ్చరికలను నమ్మవచ్చా? గత 30 రోజులు, అన్ని నగరాలు"],
  ["A warning means the AI saw at least a 50% chance of unsafe air in the next 24 hours.", "चेतावनी का मतलब है कि AI को अगले 24 घंटों में असुरक्षित हवा की कम से कम 50% संभावना दिखी।", "హెచ్చరిక అంటే రాబోయే 24 గంటల్లో ప్రమాదకర గాలికి కనీసం 50% అవకాశం ఉందని AI గుర్తించింది."],
  ["unsafe city-days warned in advance", "असुरक्षित शहर-दिनों की पहले से चेतावनी", "ప్రమాదకర నగర-రోజులకు ముందే హెచ్చరిక"],
  ["of days had the right health level", "दिनों में सही स्वास्थ्य श्रेणी", "రోజుల్లో సరైన ఆరోగ్య శ్రేణి"],
  ["Checking…", "जाँच हो रही है…", "తనిఖీ జరుగుతోంది…"],
  ["Use my location", "मेरी लोकेशन इस्तेमाल करें", "నా స్థానాన్ని ఉపయోగించు"],
  ["Your location stays on this device", "आपकी लोकेशन इसी डिवाइस पर रहती है", "మీ స్థానం ఈ పరికరంలోనే ఉంటుంది"],
  ["Finding your nearest city…", "आपका निकटतम शहर खोजा जा रहा है…", "మీ సమీప నగరాన్ని వెతుకుతోంది…"],
  ["You seem to be outside the area this site covers. Please choose a city.", "लगता है आप इस साइट के क्षेत्र से बाहर हैं। कृपया शहर चुनें।", "మీరు ఈ సైట్ పరిధికి బయట ఉన్నట్లున్నారు. దయచేసి నగరాన్ని ఎంచుకోండి."],
  ["Could not get your location. Please choose a city.", "आपकी लोकेशन नहीं मिल सकी। कृपया शहर चुनें।", "మీ స్థానం తెలియలేదు. దయచేసి నగరాన్ని ఎంచుకోండి."],
  ["Print a poster", "पोस्टर प्रिंट करें", "పోస్టర్ ముద్రించండి"],
  ["Plan my time outside", "बाहर जाने का समय तय करें", "బయట గడిపే సమయం ప్లాన్ చేయండి"],
  ["For a walk, sports, a school event or outdoor work: see the cleanest time on each day.", "सैर, खेल, स्कूल कार्यक्रम या बाहर के काम के लिए: हर दिन का सबसे साफ़ समय देखें।", "నడక, ఆటలు, పాఠశాల కార్యక్రమం లేదా బయటి పని కోసం: ప్రతి రోజు శుభ్రమైన సమయం చూడండి."],
  ["How long?", "कितनी देर?", "ఎంతసేపు?"],
  ["When?", "कब?", "ఎప్పుడు?"],
  ["1 hour", "1 घंटा", "1 గంట"],
  ["2 hours", "2 घंटे", "2 గంటలు"],
  ["3 hours", "3 घंटे", "3 గంటలు"],
  ["4 hours", "4 घंटे", "4 గంటలు"],
  ["Daytime (6 am to 6 pm)", "दिन (सुबह 6 से शाम 6)", "పగలు (ఉదయం 6 నుండి సాయంత్రం 6)"],
  ["Morning (5 am to 10 am)", "सुबह (5 से 10)", "ఉదయం (5 నుండి 10)"],
  ["Evening (4 pm to 9 pm)", "शाम (4 से 9)", "సాయంత్రం (4 నుండి 9)"],
  ["Even the cleanest time is unhealthy. Stay indoors if you can.", "सबसे साफ़ समय भी सेहत के लिए खराब है। हो सके तो घर के अंदर रहें।", "అత్యంత శుభ్రమైన సమయం కూడా ఆరోగ్యానికి హానికరం. వీలైతే ఇంట్లోనే ఉండండి."],
  ["Even the cleanest time is above the safe limit. Keep it short.", "सबसे साफ़ समय भी सुरक्षित सीमा से ऊपर है। कम समय रहें।", "అత్యంత శుభ్రమైన సమయం కూడా సురక్షిత పరిమితి కంటే ఎక్కువ. తక్కువసేపు ఉండండి."],
  ["The cleanest time is within the safe limit.", "सबसे साफ़ समय सुरक्षित सीमा के भीतर है।", "అత్యంత శుభ్రమైన సమయం సురక్షిత పరిమితిలో ఉంది."],
  ["Air quality forecast for the next 3 days", "अगले 3 दिनों का वायु गुणवत्ता पूर्वानुमान", "రాబోయే 3 రోజుల గాలి నాణ్యత అంచనా"],
  ["Numbers are PM2.5 (tiny dust) in µg/m³. India's safe limit for a day is 60.", "संख्याएँ PM2.5 (महीन धूल) µg/m³ में हैं। भारत में एक दिन की सुरक्षित सीमा 60 है।", "సంఖ్యలు PM2.5 (సూక్ష్మ ధూళి) µg/m³ లో. భారతదేశంలో ఒక రోజు సురక్షిత పరిమితి 60."],
  ["Research prototype, not an official Government service. Made by AI from atmospheric-model data, not from local sensors.", "यह शोध प्रोटोटाइप है, आधिकारिक सरकारी सेवा नहीं। AI ने इसे वायुमंडलीय मॉडल के डेटा से बनाया है, स्थानीय सेंसर से नहीं।", "ఇది పరిశోధన నమూనా, అధికారిక ప్రభుత్వ సేవ కాదు. వాతావరణ మోడల్ డేటా నుండి AI రూపొందించింది, స్థానిక సెన్సార్ల నుండి కాదు."],
  ["1 is best, 6 is worst", "1 सबसे अच्छा, 6 सबसे खराब", "1 ఉత్తమం, 6 అత్యంత చెడ్డది"],
];

const DICT = { hi: new Map(), te: new Map() };
for (const [en, hi, te] of ROWS) { DICT.hi.set(en, hi); DICT.te.set(en, te); }

// Sentences with numbers or names inside.
const PATTERNS = [
  [/^Latest data: (.+) IST$/, { hi: (m) => `नवीनतम डेटा: ${m[1]} IST`, te: (m) => `తాజా డేటా: ${m[1]} IST` }],
  [/^(.+) IST · latest$/, { hi: (m) => `${m[1]} IST · नवीनतम`, te: (m) => `${m[1]} IST · తాజా` }],
  [/^(.+) · latest$/, { hi: (m) => `${m[1]} · नवीनतम`, te: (m) => `${m[1]} · తాజా` }],
  [/^Average of all cities: (\d+) \((.+)\)$/, { hi: (m) => `सभी शहरों का औसत: ${m[1]} (${b('hi', m[2])})`, te: (m) => `అన్ని నగరాల సగటు: ${m[1]} (${b('te', m[2])})` }],
  [/^highest risk: (\d+)% chance of unsafe air$/, { hi: (m) => `सबसे अधिक जोखिम: असुरक्षित हवा की ${m[1]}% संभावना`, te: (m) => `అత్యధిక ప్రమాదం: హానికర గాలికి ${m[1]}% అవకాశం` }],
  [/^cleanest next 24 h: about (\d+)$/, { hi: (m) => `अगले 24 घंटे सबसे साफ़: लगभग ${m[1]}`, te: (m) => `రాబోయే 24 గం అత్యంత శుభ్రం: సుమారు ${m[1]}` }],
  [/^(\d+) cities, usually (.+) \((\d+)\)$/, { hi: (m) => `${m[1]} शहर, आमतौर पर ${b('hi', m[2])} (${m[3]})`, te: (m) => `${m[1]} నగరాలు, సాధారణంగా ${b('te', m[2])} (${m[3]})` }],
  [/^(.+): every day since (\d+)$/, { hi: (m) => `${m[1]}: ${m[2]} से हर दिन`, te: (m) => `${m[1]}: ${m[2]} నుండి ప్రతి రోజు` }],
  [/^Data for (.+) IST\. Move the time slider on the map to replay any moment\.$/, { hi: (m) => `${m[1]} IST का डेटा। कोई भी समय दोबारा देखने के लिए मानचित्र पर समय स्लाइडर हिलाएँ।`, te: (m) => `${m[1]} IST డేటా. ఏ సమయమైనా మళ్లీ చూడటానికి మ్యాప్‌పై సమయ స్లైడర్‌ను కదపండి.` }],
  [/^([\d.]+) a day$/, { hi: (m) => `${m[1]} प्रतिदिन`, te: (m) => `రోజుకు ${m[1]}` }],
  [/^next 24 h · (.+)$/, { hi: (m) => `अगले 24 घंटे · ${b('hi', m[1])}`, te: (m) => `రాబోయే 24 గం · ${b('te', m[1])}` }],
  [/^(\d+) next 24 h · (.+)$/, { hi: (m) => `${m[1]} अगले 24 घंटे · ${b('hi', m[2])}`, te: (m) => `${m[1]} రాబోయే 24 గం · ${b('te', m[2])}` }],
  [/^Right now: (\d+) \((.+)\) · (.+)$/, { hi: (m) => `अभी: ${m[1]} (${b('hi', m[2])}) · ${m[3]}`, te: (m) => `ఇప్పుడు: ${m[1]} (${b('te', m[2])}) · ${m[3]}` }],
  [/^Next 24 hours: (\d+) → (\d+) \((cleaner ✓|dirtier ✗)\)$/, { hi: (m) => `अगले 24 घंटे: ${m[1]} → ${m[2]} (${m[3].startsWith('cl') ? 'साफ़ ✓' : 'ज़्यादा प्रदूषित ✗'})`, te: (m) => `రాబోయే 24 గంటలు: ${m[1]} → ${m[2]} (${m[3].startsWith('cl') ? 'శుభ్రం ✓' : 'కలుషితం ✗'})` }],
  [/^, about (\d+) \((.+)\)\.$/, { hi: (m) => `, लगभग ${m[1]} (${b('hi', m[2])})।`, te: (m) => `, సుమారు ${m[1]} (${b('te', m[2])}).` }],
  [/^([\d.]+)× (calmer|windier)$/, { hi: (m) => `${m[1]}× ${m[2] === 'calmer' ? 'धीमी' : 'तेज़'}`, te: (m) => `${m[1]}× ${m[2] === 'calmer' ? 'మందం' : 'వేగం'}` }],
  [/^Like a school exam: the AI studied the years up to (.+), and was then tested on a whole year it had never seen \((.+) to (.+)\)\. No peeking at the answers\.$/, { hi: (m) => `स्कूल की परीक्षा जैसा: AI ने ${m[1]} तक के वर्षों से सीखा, फिर एक पूरे नए साल (${m[2]} से ${m[3]}) पर परखा गया जिसे उसने कभी नहीं देखा था। उत्तर पहले से नहीं देखे।`, te: (m) => `పాఠశాల పరీక్షలా: AI ${m[1]} వరకు సంవత్సరాల నుండి నేర్చుకుంది, తర్వాత ఎప్పుడూ చూడని పూర్తి సంవత్సరం (${m[2]} నుండి ${m[3]}) పై పరీక్షించబడింది. జవాబులు ముందుగా చూడలేదు.` }],
  [/^Worst hour: (\d+) \((.+)\)$/, { hi: (m) => `सबसे खराब घंटा: ${m[1]} (${b('hi', m[2])})`, te: (m) => `చెత్త గంట: ${m[1]} (${b('te', m[2])})` }],
  [/^Unusually (much|little) (.+)$/, { hi: (m) => `असामान्य रूप से ${m[1] === 'much' ? 'अधिक' : 'कम'} ${DICT.hi.get(m[2]) || m[2]}`, te: (m) => `అసాధారణంగా ${m[1] === 'much' ? 'ఎక్కువ' : 'తక్కువ'} ${DICT.te.get(m[2]) || m[2]}` }],
  [/^(\d+)% · (High|Watch|Low)$/, { hi: (m) => `${m[1]}% · ${{ High: 'उच्च', Watch: 'निगरानी', Low: 'कम' }[m[2]]}`, te: (m) => `${m[1]}% · ${{ High: 'అధికం', Watch: 'గమనించండి', Low: 'తక్కువ' }[m[2]]}` }],
  [/^([→↘↗]) (steady|better|worse)$/, { hi: (m) => `${m[1]} ${{ steady: 'स्थिर', better: 'बेहतर', worse: 'बदतर' }[m[2]]}`, te: (m) => `${m[1]} ${{ steady: 'స్థిరం', better: 'మెరుగు', worse: 'అధ్వాన్నం' }[m[2]]}` }],
  [/^Nearest city: (.+), (\d+) km away\.( Your local air may be different\.)?$/, { hi: (m) => `निकटतम शहर: ${m[1]}, ${m[2]} किमी दूर।${m[3] ? ' आपके यहाँ की हवा अलग हो सकती है।' : ''}`, te: (m) => `సమీప నగరం: ${m[1]}, ${m[2]} కి.మీ దూరం.${m[3] ? ' మీ ప్రాంతంలో గాలి వేరుగా ఉండవచ్చు.' : ''}` }],
  [/^(\d+) · (Good|Satisfactory|Moderate|Poor|Very poor|Severe)$/, { hi: (m) => `${m[1]} · ${b('hi', m[2])}`, te: (m) => `${m[1]} · ${b('te', m[2])}` }],
  [/^Downloaded (.+)$/, { hi: (m) => `डाउनलोड हुआ: ${m[1]}`, te: (m) => `డౌన్‌లోడ్ అయింది: ${m[1]}` }],
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CAL = {
  hi: { m: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], d: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'], to: 'से' },
  te: { m: ['జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్'], d: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'], to: 'నుండి' },
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DATE_WORD = new RegExp(`\\b(${MONTHS.join('|')}|${MONTHS.map((m) => m.slice(0, 3)).join('|')}|${DAYS.join('|')}|am|pm|to)\\b`, 'g');
function dates(s) {
  const c = CAL[lang];
  return s.replace(DATE_WORD, (w) => {
    if (w === 'am' || w === 'pm') return w.toUpperCase();
    if (w === 'to') return c.to;
    const d = DAYS.indexOf(w);
    if (d >= 0) return c.d[d];
    const m = MONTHS.findIndex((x) => x === w || x.slice(0, 3) === w);
    return m >= 0 ? c.m[m] : w;
  });
}
const ONLY_DATE = /^[\d\s,:–·+\-]*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Sun|Mon|Tue|Wed|Thu|Fri|Sat|am|pm|to|IST)[\d\s,:–·+\-]*)+$/;

export function t(s) {
  if (lang === 'en' || s == null) return s;
  const key = String(s).replace(/\s+/g, ' ').trim();
  const hit = DICT[lang].get(key);
  if (hit != null) return hit;
  for (const [re, fns] of PATTERNS) {
    const m = key.match(re);
    if (m) return dates(fns[lang](m));
  }
  if (ONLY_DATE.test(key)) return dates(key);
  return s;
}

// Sentences whose word order differs between languages.
export function summaryHTML({ city, chip, val, above, trend }) {
  const lim = above ? { en: '<b class="warn">above</b>', hi: '<b class="warn">ऊपर</b>', te: '<b class="warn">ఎక్కువ</b>' }
    : { en: '<b class="ok">within</b>', hi: '<b class="ok">अंदर</b>', te: '<b class="ok">లోపల</b>' };
  const tr = { worse: ['getting worse', 'और खराब हो रही है', 'మరింత క్షీణిస్తోంది'], better: ['getting better', 'सुधर रही है', 'మెరుగవుతోంది'], same: ['staying about the same', 'लगभग वैसी ही रहेगी', 'దాదాపు అలాగే ఉంటుంది'] }[trend];
  if (lang === 'hi') return `<b>${city}</b> में अगले 24 घंटे हवा ${chip} रहने की संभावना है (लगभग ${val}, भारत की सुरक्षित सीमा 60 से ${lim.hi})। हवा ${tr[1]}।`;
  if (lang === 'te') return `<b>${city}</b>లో రాబోయే 24 గంటలు గాలి ${chip}గా ఉండే అవకాశం ఉంది (సుమారు ${val}, భారత సురక్షిత పరిమితి 60 కంటే ${lim.te}). గాలి ${tr[2]}.`;
  return `In <b>${city}</b>, the next 24 hours look ${chip} (about ${val}, ${lim.en} India's safe limit of 60). The air is ${tr[0]}.`;
}

// ---- DOM translation ----
const ORIG = new WeakMap();   // text node -> English text
const MINE = new WeakMap();   // text node -> text we last wrote
const ATTRS = ['placeholder', 'aria-label', 'title', 'data-tip'];
const SKIP = 'script,style,code,kbd,#labels';

function doText(node) {
  const p = node.parentElement;
  if (!p || p.closest(SKIP)) return;
  const cur = node.data;
  if (MINE.get(node) !== cur) ORIG.set(node, cur);     // the app changed it: new English
  const en = ORIG.get(node);
  if (!/[A-Za-z]/.test(en)) return;
  const core = en.trim();
  if (!core) return;
  const out = lang === 'en' ? en : en.replace(core, t(core));
  if (out !== cur) { node.data = out; }
  MINE.set(node, out);
}
const ATTR_ORIG = new WeakMap();
function doAttrs(el) {
  let o = ATTR_ORIG.get(el);
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const v = el.getAttribute(a);
    if (!o) { o = {}; ATTR_ORIG.set(el, o); }
    if (o['_' + a] !== v) o[a] = v;
    const out = lang === 'en' ? o[a] : t(o[a]);
    o['_' + a] = out;
    if (out !== v) el.setAttribute(a, out);
  }
}
function walk(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 || root.closest?.(SKIP)) return;
  doAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
}

let observer;
export function initI18n() {
  document.documentElement.lang = lang === 'en' ? 'en-IN' : lang;
  walk(document.body);
  observer = new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
      else r.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.lang === lang);
    btn.onclick = () => setLang(btn.dataset.lang);
  });
}

export function setLang(l) {
  if (!LANGS[l] || l === lang) return;
  lang = l;
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l === 'en' ? 'en-IN' : l;
  document.querySelectorAll('[data-lang]').forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.lang === l));
  walk(document.body);
  window.dispatchEvent(new Event('langchange'));   // re-render canvas text and reordered sentences
}
