import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidDecode,
  downloadContentFromMessage
} from '@whiskeysockets/baileys';
import pino from 'pino';
import fs from 'fs';

const PHONE_NUMBER = '201023187778';
const OWNER_JID = `${PHONE_NUMBER}@s.whatsapp.net`;
const AUTH_FOLDER = './auth_info_baileys';
const PAIRING_FILE = './pairing_code.txt';

const botName = 'الـلـورد كَـسـاحَـة';
const headerDecor = `༺ ⫷ ♛ ${botName} ♛ ⫸ ༻`;

let pairingRequested = false;

// --- بيانات الألعاب والأدمن والإنذارات ---
const userPointsMap = new Map();
const warningsMap = new Map();
const mutedUsers = new Set();
const activeGames = new Map(); // chatId -> { type: 'flag' | 'anime', answer, aliases, attemptsLeft, timer }

const jokesList = [
  'مرة واحد دخل مطعم قاله عندكم أكل؟ قاله أيوة، قاله طب هات واحد مات.',
  'مرة كسلان وقع من الدور العاشر، نزل بعد أسبوع.',
  'مرة واحد اشترى ساعة وقّفها عشان متخلصش.',
  'مرة بطيخة قالت للتانية: إنتي حمرا من جوه ليه؟ قالتلها: من الكسوف.',
  'مرة أستاذ سأل طالب: إيه اللي بيمشي على الأرض وله 4 رجلين؟ قاله: كلب، قاله: طب واللي بيمشي وله رجلين؟ قاله: أنا يا أستاذ.',
  'مرة واحد بخيل ابنه جاب 99%، ضربه وقاله: فين الـ 1% يا فاشل؟',
  'مرة مذيع بيسأل واحد: لو كسبت مليون جنيه هتعمل إيه؟ قاله: هسدد ديوني، قاله: والباقي؟ قاله: يستنوا شوية.',
  'مرة حرامي دخل بيت لقى مفيش حاجة، ساب 100 جنيه وكتب: اشتري لنفسك حاجة.',
  'مرة واحد راح للدكتور قاله: كل ما أشرب شاي عيني بتوجعني، قاله: شيل المعلقة من الكوباية.',
  'مرة غبي لقى فانوس سحري، مسحه طلعله العفريت قاله: شبيك لبيك، قاله: لأ شبيك بس.',
  'مرة واحد فتح التلاجة لقى الجيلي بيرعش، قاله: متخافش هشرب مية.',
  'مرة نملة ماشية مع فيل، الفيل مات، النملة فضلت تعيط وتقول: ده كان حبيبي... طول عمرنا هنشيل بعض.',
  'مرة واحد بيقول لصاحبه: إمتى تحس إنك كبرت؟ قاله: لما أطفي النور وألاقي السرير بعيد.',
  'مرة واحد راح يشتري نظارة شمس، قاله: عاوز حاجة تداري عيوب وشّي، قاله: خد جردل.',
  'مرة صرصار دخل حمام، طلع مبسوط وقال: أخيرًا بقيت صرصار حمام.',
  'مرة واحد حب يصحى بدري، ضبط المنبه على 6 الصبح، صحي 6:05 قاله: بقولك إيه، إنت رنيت؟',
  'مرة واحد اشترى عربية قديمة، كل ما يركبها يقولها: بسم الله الرحمن الرحيم، تمشي شوية وتقف يقولها: إنا لله وإنا إليه راجعون.',
  'مرة مدرس عربي سأل تلميذ: أعرب "ضرب الولد الكرة"، قاله: فعل ماض مبني على الغل.',
  'مرة واحد مسطول قاعد في الظلام، صاحبه قاله: منور، قاله: معلش أصل الكهربا قاطعة.',
  'مرة واحد راح يخطب، أبو العروسة قاله: مهري غالي، قاله: وأنا هتجوزها في المحل؟',
  'مرة فرخة بتجري ورا عربية، قالتلها: استني ده أنا زيك في المشي بس ليا ريش.',
  'مرة واحد نسي الباسورد بتاع موبايلـه، قعد يعيط لحد ما الموبايل صعب عليه وفتح.',
  'مرة قطة دخلت سوبر ماركت، شافت لبن، قالت: يا سلام على الكرم.',
  'مرة واحد دخل الامتحان، الورقة فاضية، كتب في الآخر: والباقي في علم الغيب.',
  'مرة حمار بيسأل حصان: إنت ليه مشهور؟ قاله: عشان في سباقات، قاله: وأنا؟ قاله: إنت في الكوميديا.',
  'مرة واحد قال لمراته: إيه رأيك نخرج النهاردة؟ قالتله: فكرة حلوة، قالها: طب اقعدي إنتي وأنا هتمشى.',
  'مرة طباخ عمل شوربة، دقها لقاها دلعة، حط ملح كتير بقت حادقة، قال: خلاص نعملها مخلل.',
  'مرة واحد راح يشتري جزمة، قاله: مقاسك كام؟ قاله: 42، قاله: طب خد 44 عشان تيجي على قدك.',
  'مرة عصفور واقف على شجرة، شاف صياد، قاله: لو راجل اضرب، الصياد ضرب، العصفور قاله: برافو بس مفيش دقة.',
  'مرة واحد اشترى بطيخة طلعت قرعة، زعل وقال: حرام يلبسوا البطيخ باروكة.',
  'مرة واحد قال لصاحبه: أنا بقيت أنسى بسرعة، قاله: بتنسى إيه؟ قاله: نسيت.',
  'مرة كلب دخل جامع، الإمام قاله: امشي، قاله: هو أنا جيت أخطب؟',
  'مرة واحد بيسأل صاحبه: الساعة كام؟ قاله: معرفش، قاله: طب ومعاك كام؟ قاله: 10 جنيه، قاله: خلاص خليها 10.',
  'مرة واحد فتح محل عصير، سماه: عصير عيني.',
  'مرة ذبابة وقفت على مناخير واحد، عطس، قالتله: يرحمكم الله.',
  'مرة واحد اشترى قلم حبر، خلص الحبر قاله: ده قلم كذاب.',
  'مرة أرنب ماشي، شاف أسد، قاله: إزيك يا عم الأسد؟ الأسد بصله، الأرنب قاله: بهزر معاك يا عم.',
  'مرة واحد راح ينام، لقى الناموس عامل حفلة، قالهم: كملوا وأنا هنام على الكنبة.',
  'مرة واحد بيسأل دكتور: هو أنا هعيش قد إيه؟ قاله: 5، قاله: 5 سنين ولا 5 شهور؟ قاله: 4... 3...',
  'مرة واحد كتب بوست على فيسبوك: أنا حزين، جاله لايك من أمه، كتب: الحمد لله.',
  'مرة سمكة قالت للتانية: إنتي بتعملي إيه؟ قالتلها: ولا حاجة ببلبط.',
  'مرة واحد اشترى تليفون جديد، قعد يكلمه عشان يتعود على صوته.',
  'مرة حرامي سرق بنك، طلع لقى الفلوس مزورة، رجع يشتكي للمدير.',
  'مرة واحد راح يشتري ساعة حائط، قاله: بكام؟ قاله: بـ 200، قاله: وليه غالية؟ قاله: عشان بتقول الحقيقة.',
  'مرة واحد بيقول لابنه: ذاكر عشان تنجح، قاله: وأنجح ليه ما أنا عايش كويس؟',
  'مرة جمل دخل مطعم، قاله: تحب تاكل إيه؟ قاله: شوك وبطيخ.',
  'مرة واحد فتح شباك العربية، الهوا طير الطاقية، قالها: روحي وارجعي.',
  'مرة واحد راح للدكتور قاله: بنسى بسرعة، قاله: من إمتى؟ قاله: من إمتى إيه؟',
  'مرة واحد اشترى كرسي هزاز، قعد عليه، حس إنه مسافر.',
  'مرة واحد قال لصاحبه: أنا نفسي أبقى غني، قاله: اشتغل، قاله: لأ أنا عاوزها تيجي بالحب.'
];

// --- أعلام العالم (صور حقيقية عبر flagcdn.com) ---
const WORLD_FLAGS_RAW = [
  ['eg', 'مصر', ['مصر', 'Egypt']],
  ['sa', 'السعودية', ['السعودية', 'Saudi Arabia', 'KSA']],
  ['ae', 'الإمارات', ['الامارات', 'الإمارات', 'UAE']],
  ['ma', 'المغرب', ['المغرب', 'Morocco']],
  ['dz', 'الجزائر', ['الجزائر', 'Algeria']],
  ['tn', 'تونس', ['تونس', 'Tunisia']],
  ['iq', 'العراق', ['العراق', 'Iraq']],
  ['jo', 'الأردن', ['الاردن', 'الأردن', 'Jordan']],
  ['ps', 'فلسطين', ['فلسطين', 'Palestine']],
  ['lb', 'لبنان', ['لبنان', 'Lebanon']],
  ['sy', 'سوريا', ['سوريا', 'سورية', 'Syria']],
  ['kw', 'الكويت', ['الكويت', 'Kuwait']],
  ['qa', 'قطر', ['قطر', 'Qatar']],
  ['bh', 'البحرين', ['البحرين', 'Bahrain']],
  ['om', 'عمان', ['عمان', 'عُمان', 'Oman']],
  ['ye', 'اليمن', ['اليمن', 'Yemen']],
  ['ly', 'ليبيا', ['ليبيا', 'Libya']],
  ['sd', 'السودان', ['السودان', 'Sudan']],
  ['mr', 'موريتانيا', ['موريتانيا', 'Mauritania']],
  ['so', 'الصومال', ['الصومال', 'Somalia']],
  ['dj', 'جيبوتي', ['جيبوتي', 'Djibouti']],
  ['km', 'جزر القمر', ['جزر القمر', 'Comoros']],
  ['tr', 'تركيا', ['تركيا', 'Turkey']],
  ['ir', 'إيران', ['ايران', 'إيران', 'Iran']],
  ['jp', 'اليابان', ['اليابان', 'Japan']],
  ['kr', 'كوريا الجنوبية', ['كوريا الجنوبية', 'كوريا', 'South Korea']],
  ['kp', 'كوريا الشمالية', ['كوريا الشمالية', 'North Korea']],
  ['cn', 'الصين', ['الصين', 'China']],
  ['in', 'الهند', ['الهند', 'India']],
  ['pk', 'باكستان', ['باكستان', 'Pakistan']],
  ['id', 'إندونيسيا', ['اندونيسيا', 'إندونيسيا', 'Indonesia']],
  ['my', 'ماليزيا', ['ماليزيا', 'Malaysia']],
  ['th', 'تايلاند', ['تايلاند', 'Thailand']],
  ['vn', 'فيتنام', ['فيتنام', 'Vietnam']],
  ['ph', 'الفلبين', ['الفلبين', 'Philippines']],
  ['bd', 'بنغلاديش', ['بنغلاديش', 'Bangladesh']],
  ['af', 'أفغانستان', ['افغانستان', 'أفغانستان', 'Afghanistan']],
  ['az', 'أذربيجان', ['اذربيجان', 'أذربيجان', 'Azerbaijan']],
  ['kz', 'كازاخستان', ['كازاخستان', 'Kazakhstan']],
  ['uz', 'أوزبكستان', ['اوزبكستان', 'أوزبكستان', 'Uzbekistan']],
  ['ru', 'روسيا', ['روسيا', 'Russia']],
  ['ua', 'أوكرانيا', ['اوكرانيا', 'أوكرانيا', 'Ukraine']],
  ['gb', 'المملكة المتحدة', ['بريطانيا', 'انجلترا', 'المملكة المتحدة', 'UK']],
  ['fr', 'فرنسا', ['فرنسا', 'France']],
  ['de', 'ألمانيا', ['المانيا', 'ألمانيا', 'Germany']],
  ['it', 'إيطاليا', ['ايطاليا', 'إيطاليا', 'Italy']],
  ['es', 'إسبانيا', ['اسبانيا', 'إسبانيا', 'Spain']],
  ['pt', 'البرتغال', ['البرتغال', 'Portugal']],
  ['nl', 'هولندا', ['هولندا', 'Netherlands']],
  ['be', 'بلجيكا', ['بلجيكا', 'Belgium']],
  ['ch', 'سويسرا', ['سويسرا', 'Switzerland']],
  ['at', 'النمسا', ['النمسا', 'Austria']],
  ['se', 'السويد', ['السويد', 'Sweden']],
  ['no', 'النرويج', ['النرويج', 'Norway']],
  ['dk', 'الدنمارك', ['الدنمارك', 'Denmark']],
  ['fi', 'فنلندا', ['فنلندا', 'Finland']],
  ['pl', 'بولندا', ['بولندا', 'Poland']],
  ['gr', 'اليونان', ['اليونان', 'Greece']],
  ['ro', 'رومانيا', ['رومانيا', 'Romania']],
  ['hu', 'المجر', ['المجر', 'Hungary']],
  ['cz', 'التشيك', ['التشيك', 'Czechia']],
  ['ie', 'أيرلندا', ['ايرلندا', 'أيرلندا', 'Ireland']],
  ['hr', 'كرواتيا', ['كرواتيا', 'Croatia']],
  ['rs', 'صربيا', ['صربيا', 'Serbia']],
  ['bg', 'بلغاريا', ['بلغاريا', 'Bulgaria']],
  ['sk', 'سلوفاكيا', ['سلوفاكيا', 'Slovakia']],
  ['si', 'سلوفينيا', ['سلوفينيا', 'Slovenia']],
  ['ee', 'إستونيا', ['استونيا', 'إستونيا', 'Estonia']],
  ['lv', 'لاتفيا', ['لاتفيا', 'Latvia']],
  ['lt', 'ليتوانيا', ['ليتوانيا', 'Lithuania']],
  ['is', 'أيسلندا', ['ايسلندا', 'أيسلندا', 'Iceland']],
  ['us', 'الولايات المتحدة', ['امريكا', 'أمريكا', 'الولايات المتحدة', 'USA']],
  ['ca', 'كندا', ['كندا', 'Canada']],
  ['mx', 'المكسيك', ['المكسيك', 'Mexico']],
  ['br', 'البرازيل', ['البرازيل', 'Brazil']],
  ['ar', 'الأرجنتين', ['الارجنتين', 'الأرجنتين', 'Argentina']],
  ['co', 'كولومبيا', ['كولومبيا', 'Colombia']],
  ['cl', 'تشيلي', ['تشيلي', 'Chile']],
  ['pe', 'بيرو', ['بيرو', 'Peru']],
  ['ve', 'فنزويلا', ['فنزويلا', 'Venezuela']],
  ['uy', 'أوروغواي', ['اوروغواي', 'أوروغواي', 'Uruguay']],
  ['py', 'باراغواي', ['باراغواي', 'Paraguay']],
  ['bo', 'بوليفيا', ['بوليفيا', 'Bolivia']],
  ['ec', 'الإكوادور', ['الاكوادور', 'الإكوادور', 'Ecuador']],
  ['cu', 'كوبا', ['كوبا', 'Cuba']],
  ['jm', 'جامايكا', ['جامايكا', 'Jamaica']],
  ['pa', 'بنما', ['بنما', 'Panama']],
  ['cr', 'كوستاريكا', ['كوستاريكا', 'Costa Rica']],
  ['do', 'الدومينيكان', ['الدومينيكان', 'Dominican Republic']],
  ['ng', 'نيجيريا', ['نيجيريا', 'Nigeria']],
  ['za', 'جنوب أفريقيا', ['جنوب افريقيا', 'جنوب أفريقيا', 'South Africa']],
  ['ke', 'كينيا', ['كينيا', 'Kenya']],
  ['et', 'إثيوبيا', ['اثيوبيا', 'إثيوبيا', 'Ethiopia']],
  ['gh', 'غانا', ['غانا', 'Ghana']],
  ['cm', 'الكاميرون', ['الكاميرون', 'Cameroon']],
  ['sn', 'السنغال', ['السنغال', 'Senegal']],
  ['ci', 'ساحل العاج', ['ساحل العاج', 'كوت ديفوار', 'Ivory Coast']],
  ['tz', 'تنزانيا', ['تنزانيا', 'Tanzania']],
  ['ug', 'أوغندا', ['اوغندا', 'أوغندا', 'Uganda']],
  ['ao', 'أنغولا', ['انغولا', 'أنغولا', 'Angola']],
  ['mz', 'موزمبيق', ['موزمبيق', 'Mozambique']],
  ['mg', 'مدغشقر', ['مدغشقر', 'Madagascar']],
  ['zw', 'زيمبابوي', ['زيمبابوي', 'Zimbabwe']],
  ['au', 'أستراليا', ['استراليا', 'أستراليا', 'Australia']],
  ['nz', 'نيوزيلندا', ['نيوزيلندا', 'New Zealand']],
  ['fj', 'فيجي', ['فيجي', 'Fiji']],
  ['pg', 'بابوا غينيا الجديدة', ['بابوا غينيا الجديدة', 'Papua New Guinea']]
];

const flagsData = WORLD_FLAGS_RAW.map(([code, country, aliases]) => ({
  code,
  country,
  aliases,
  imageUrl: `https://flagcdn.com/w640/${code}.png`
}));

// --- 55 شخصية أنمي بصور عشوائية ---
const ANIME_CHARS_RAW = [
  ['ناروتو أوزوماكي', ['ناروتو', 'Naruto'], 'https://cdn.myanimelist.net/images/characters/2/284121.jpg', 'نينجا من قرية الورق يحلم بأن يصبح الهوكاجي'],
  ['ساسكي أوتشيها', ['ساسكي', 'Sasuke'], 'https://cdn.myanimelist.net/images/characters/9/131317.jpg', 'من عشيرة الأوتشيها وصاحب الشارينغان'],
  ['كاكاشي هاتاكي', ['كاكاشي', 'Kakashi'], 'https://cdn.myanimelist.net/images/characters/7/284129.jpg', 'ناسخ الألف تقنية ومعلم الفريق السابع'],
  ['إيتاتشي أوتشيها', ['ايتاتشي', 'إيتاتشي', 'Itachi'], 'https://cdn.myanimelist.net/images/characters/12/492389.jpg', 'عبقري عشيرة الأوتشيها ومستخدم المانجيكيو'],
  ['ميناتو ناميكازي', ['ميناتو', 'Minato'], 'https://cdn.myanimelist.net/images/characters/7/78831.jpg', 'الهوكاجي الرابع ووميض كونوها الأصفر'],
  ['جيرايا', ['جيرايا', 'Jiraiya'], 'https://cdn.myanimelist.net/images/characters/10/107605.jpg', 'أحد السانين الأسطوريين في ناروتو'],
  ['مادارا أوتشيها', ['مادارا', 'Madara'], 'https://cdn.myanimelist.net/images/characters/15/180137.jpg', 'مؤسس كونوها الأسطوري في ناروتو'],
  ['هيناتا هيوغا', ['هيناتا', 'Hinata'], 'https://cdn.myanimelist.net/images/characters/8/284125.jpg', 'وريثة عشيرة هيوغا صاحبة البياكوغان'],
  ['مونكي دي لوفي', ['لوفي', 'Luffy'], 'https://cdn.myanimelist.net/images/characters/9/310779.jpg', 'قبطان قبعة القش صاحب فاكهة المطاط'],
  ['رورونوا زورو', ['زورو', 'Zoro'], 'https://cdn.myanimelist.net/images/characters/3/558445.jpg', 'سياف طاقم قبعة القش بثلاثة سيوف'],
  ['سانجي', ['سانجي', 'Sanji'], 'https://cdn.myanimelist.net/images/characters/5/136769.jpg', 'طباخ قبعة القش ومقاتل الركلات'],
  ['نامي', ['نامي', 'Nami'], 'https://cdn.myanimelist.net/images/characters/2/263249.jpg', 'ملاحة طاقم قبعة القش'],
  ['شانكس', ['شانكس', 'Shanks'], 'https://cdn.myanimelist.net/images/characters/10/104591.jpg', 'أحد الأباطرة الأربعة ذو الشعر الأحمر'],
  ['بورتغاس دي إيس', ['ايس', 'إيس', 'Ace'], 'https://cdn.myanimelist.net/images/characters/5/98463.jpg', 'قائد الفرقة الثانية بفاكهة اللهب'],
  ['ترافلغار لاو', ['لاو', 'Law'], 'https://cdn.myanimelist.net/images/characters/14/231559.jpg', 'جراح الموت وصاحب فاكهة الغرفة'],
  ['دونكيهوتي دوفلامينغو', ['دوفلامينغو', 'Doflamingo'], 'https://cdn.myanimelist.net/images/characters/16/220265.jpg', 'أمير دريسروزا مستخدم الخيوط'],
  ['سون غوكو', ['غوكو', 'جوكو', 'Goku'], 'https://cdn.myanimelist.net/images/characters/2/284123.jpg', 'محارب السايان بطل دراغون بول'],
  ['فيجيتا', ['فيجيتا', 'Vegeta'], 'https://cdn.myanimelist.net/images/characters/8/30315.jpg', 'أمير السايان ومنافس غوكو'],
  ['غوهان', ['غوهان', 'Gohan'], 'https://cdn.myanimelist.net/images/characters/11/55029.jpg', 'ابن غوكو الذي هزم سيل'],
  ['بيروس', ['بيروس', 'Beerus'], 'https://cdn.myanimelist.net/images/characters/13/213987.jpg', 'حاكم الدمار في الكون السابع'],
  ['ليفاي أكرمان', ['ليفاي', 'Levi'], 'https://cdn.myanimelist.net/images/characters/2/241413.jpg', 'أقوى جندي في فيلق الاستطلاع'],
  ['إيرين ييغر', ['ايرين', 'إيرين', 'Eren'], 'https://cdn.myanimelist.net/images/characters/10/216895.jpg', 'بطل هجوم العمالقة وحامل المؤسس'],
  ['ميكاسا أكرمان', ['ميكاسا', 'Mikasa'], 'https://cdn.myanimelist.net/images/characters/11/216897.jpg', 'مقاتلة النخبة في هجوم العمالقة'],
  ['تانجيرو كامادو', ['تانجيرو', 'Tanjiro'], 'https://cdn.myanimelist.net/images/characters/6/389904.jpg', 'سياف قاتل الشياطين بتنفس الماء والشمس'],
  ['نيزوكو كامادو', ['نيزوكو', 'Nezuko'], 'https://cdn.myanimelist.net/images/characters/12/389905.jpg', 'شقيقة تانجيرو التي تحولت لشيطان'],
  ['زينيتسو أغاتسوما', ['زينيتسو', 'Zenitsu'], 'https://cdn.myanimelist.net/images/characters/14/389906.jpg', 'مستخدم تنفس الصاعقة'],
  ['إينوسكي هاشيبيرا', ['اينوسكي', 'إينوسكي', 'Inosuke'], 'https://cdn.myanimelist.net/images/characters/15/389907.jpg', 'مقاتل بقناع خنزير بري'],
  ['كيوجورو رينغوكو', ['رينغوكو', 'Rengoku'], 'https://cdn.myanimelist.net/images/characters/6/435782.jpg', 'هاشيرا اللهب في قاتل الشياطين'],
  ['غوجو ساتورو', ['غوجو', 'جوجو', 'Gojo'], 'https://cdn.myanimelist.net/images/characters/14/425823.jpg', 'أقوى ساحر جوجوتسو بعصابة العينين'],
  ['يوجي إيتادوري', ['ايتادوري', 'إيتادوري', 'Yuji'], 'https://cdn.myanimelist.net/images/characters/13/363128.jpg', 'مضيف سوكونا في جوجوتسو كايسن'],
  ['ميغومي فوشيغورو', ['ميغومي', 'Megumi'], 'https://cdn.myanimelist.net/images/characters/15/363130.jpg', 'مستخدم الظلال العشر في جوجوتسو'],
  ['ريومين سوكونا', ['سوكونا', 'Sukuna'], 'https://cdn.myanimelist.net/images/characters/9/423965.jpg', 'ملك اللعنات في جوجوتسو كايسن'],
  ['إيتشيغو كوروساكي', ['ايتشيغو', 'إيتشيغو', 'Ichigo'], 'https://cdn.myanimelist.net/images/characters/3/56125.jpg', 'شينيغامي بليتش ذو الشعر البرتقالي'],
  ['سوسكي آيزن', ['ايزن', 'آيزن', 'Aizen'], 'https://cdn.myanimelist.net/images/characters/6/94600.jpg', 'قائد سابق في بليتش صاحب الكيوكا سويغيتسو'],
  ['إل إل لاوليت', ['ال', 'إل', 'L'], 'https://cdn.myanimelist.net/images/characters/10/24921.jpg', 'المحقق العبقري في مذكرة الموت'],
  ['لايت ياغامي', ['لايت', 'كيرا', 'Light'], 'https://cdn.myanimelist.net/images/characters/6/63870.jpg', 'صاحب مذكرة الموت في ديث نوت'],
  ['إيزوكو ميدوريا', ['ديكو', 'ميدوريا', 'Deku'], 'https://cdn.myanimelist.net/images/characters/7/299405.jpg', 'وريث ون فور أول في أكاديمية الأبطال'],
  ['كاتسوكي باكوغو', ['باكوغو', 'Bakugo'], 'https://cdn.myanimelist.net/images/characters/12/299407.jpg', 'بطل الانفجارات ومنافس ديكو'],
  ['شوتو تودوروكي', ['تودوروكي', 'Todoroki'], 'https://cdn.myanimelist.net/images/characters/14/299413.jpg', 'مستخدم الجليد والنار في أكاديمية الأبطال'],
  ['أول مايت', ['اول مايت', 'All Might'], 'https://cdn.myanimelist.net/images/characters/16/299415.jpg', 'رمز السلام في أكاديمية الأبطال'],
  ['سايتاما', ['سايتاما', 'Saitama'], 'https://cdn.myanimelist.net/images/characters/11/284117.jpg', 'البطل الأصلع الذي يهزم أعداءه بلكمة واحدة'],
  ['غينوس', ['غينوس', 'Genos'], 'https://cdn.myanimelist.net/images/characters/7/284119.jpg', 'السايبورغ وتلميذ سايتاما'],
  ['غون فريكس', ['غون', 'Gon'], 'https://cdn.myanimelist.net/images/characters/11/157591.jpg', 'بطل القناص الباحث عن والده'],
  ['كيلوا زولديك', ['كيلوا', 'Killua'], 'https://cdn.myanimelist.net/images/characters/2/327920.jpg', 'صديق غون من عائلة القتلة زولديك'],
  ['هيسوكا موروف', ['هيسوكا', 'Hisoka'], 'https://cdn.myanimelist.net/images/characters/6/160095.jpg', 'مقاتل المهرج وأوراق اللعب في القناص'],
  ['كورابيكا', ['كورابيكا', 'Kurapika'], 'https://cdn.myanimelist.net/images/characters/4/157595.jpg', 'آخر أفراد عشيرة كوروتا ذو العيون القرمزية'],
  ['إدوارد إلريك', ['ادوارد', 'إدوارد', 'Edward'], 'https://cdn.myanimelist.net/images/characters/9/72533.jpg', 'الخيميائي المعدني الكامل'],
  ['لولوش لامبروج', ['لولوش', 'Lelouch'], 'https://cdn.myanimelist.net/images/characters/4/35115.jpg', 'صاحب الجياس في كود غياس'],
  ['كانيكي كين', ['كانيكي', 'Kaneki'], 'https://cdn.myanimelist.net/images/characters/15/241677.jpg', 'بطل طوكيو غول'],
  ['ثورفين', ['ثورفين', 'Thorfinn'], 'https://cdn.myanimelist.net/images/characters/12/422894.jpg', 'بطل فينلاند ساغا'],
  ['أوستا', ['استا', 'أوستا', 'Asta'], 'https://cdn.myanimelist.net/images/characters/10/341797.jpg', 'بطل البرسيم الأسود ومستخدم مضاد السحر'],
  ['يونهو', ['يونهو', 'Yuno'], 'https://cdn.myanimelist.net/images/characters/5/341799.jpg', 'منافس أستا ومستخدم الرياح'],
  ['سوبارو ناتسوكي', ['سوبارو', 'Subaru'], 'https://cdn.myanimelist.net/images/characters/15/303031.jpg', 'بطل ري زيرو صاحب العودة بالموت'],
  ['ريم', ['ريم', 'Rem'], 'https://cdn.myanimelist.net/images/characters/14/305749.jpg', 'خادمة ري زيرو ذات الشعر الأزرق'],
  ['مورياتي', ['مورياتي', 'Moriarty'], 'https://cdn.myanimelist.net/images/characters/7/413457.jpg', 'عبقري الجريمة في مورياتي الوطني']
];

const animeCharactersData = ANIME_CHARS_RAW.map(([name, aliases, imageUrl, hint]) => ({
  name,
  aliases: [name, ...aliases],
  imageUrl,
  hint
}));

// --- دوال مساعدة ---
function formatBold(text) {
  return `*${String(text).replace(/\*/g, '')}*`;
}

function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[أإآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}

function decodeJid(jid) {
  if (!jid) return jid;
  const decoded = jidDecode(jid);
  return decoded ? `${decoded.user}@${decoded.server}` : jid;
}

function isOwner(senderJid) {
  const cleanSender = decodeJid(senderJid);
  return cleanSender === OWNER_JID || cleanSender.startsWith(`${PHONE_NUMBER}@`);
}

function getMentionedJids(msg) {
  const contextInfo =
    msg.message?.extendedTextMessage?.contextInfo ||
    msg.message?.imageMessage?.contextInfo ||
    msg.message?.videoMessage?.contextInfo ||
    msg.message?.documentMessage?.contextInfo ||
    {};
  return (contextInfo.mentionedJid || []).map(decodeJid);
}

function getQuotedInfo(msg) {
  const contextInfo =
    msg.message?.extendedTextMessage?.contextInfo ||
    msg.message?.imageMessage?.contextInfo ||
    msg.message?.videoMessage?.contextInfo ||
    {};
  const participant = contextInfo.participant ? decodeJid(contextInfo.participant) : null;
  const stanzaId = contextInfo.stanzaId;
  const quotedMessage = contextInfo.quotedMessage;
  return { participant, stanzaId, quotedMessage, contextInfo };
}

function extractMessageText(msg) {
  const m = msg.message;
  if (!m) return '';
  if (m.conversation) return m.conversation;
  if (m.extendedTextMessage?.text) return m.extendedTextMessage.text;
  if (m.imageMessage?.caption) return m.imageMessage.caption;
  if (m.videoMessage?.caption) return m.videoMessage.caption;
  return '';
}

function addPoints(jid, amount = 1) {
  const clean = decodeJid(jid);
  const current = userPointsMap.get(clean) || 0;
  const next = current + amount;
  userPointsMap.set(clean, next);
  return next;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function fetchImageBuffer(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const arrBuf = await res.arrayBuffer();
  return Buffer.from(arrBuf);
}

// --- حفظ وإرسال كود الربط ---
async function dispatchPairingCode(sock, phoneNumber) {
  try {
    const rawCode = await sock.requestPairingCode(phoneNumber);
    const cleanCode = String(rawCode || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const formattedCode = cleanCode.match(/.{1,4}/g)?.join('-') || rawCode;

    console.log('====================================');
    console.log('كود الربط الجديد:', formattedCode);
    console.log('====================================');

    const logContent =
      `كود الربط: ${formattedCode}\n` +
      `الوقت: ${new Date().toLocaleString('ar-EG')}\n`;

    fs.writeFileSync(PAIRING_FILE, logContent, 'utf8');

    const pairingText = formatBold(
      `${headerDecor}\n\n🔗 كود الربط الخاص بك:\n\n${formattedCode}`
    );
    await sock.sendMessage(OWNER_JID, { text: pairingText });
  } catch (err) {
    console.error('تعذر توليد أو إرسال كود الربط حالياً:', err?.message || err);
  }
}

// --- بدء تشغيل البوت ---
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '22.04.4']
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if ((qr || connection === 'connecting') && !sock.authState.creds.registered && !pairingRequested) {
      pairingRequested = true;
      await dispatchPairingCode(sock, PHONE_NUMBER);
    }

    if (connection === 'open') {
      pairingRequested = false;
      console.log(`✅ تم الاتصال بنجاح بالبوت: ${botName}`);
    }

    if (connection === 'close') {
      pairingRequested = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      console.log(`⚠️ انقطع الاتصال - statusCode: ${statusCode || 'غير معروف'}`);

      if (statusCode === 428) {
        console.log('⏳ تم رصد استجابة 428 (تقييد مؤقت أو إغلاق أثناء الربط). يرجى الانتظار قبل إعادة المحاولة.');
      }

      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) {
        setTimeout(() => {
          startBot();
        }, 4000);
      } else {
        console.log('❌ تم تسجيل الخروج نهائيًا من الجهاز.');
      }
    }
  });

  // --- الترحيب والوداع التلقائي في الجروبات ---
  sock.ev.on('group-participants.update', async (event) => {
    try {
      const { id: groupJid, participants, action } = event;
      if (!groupJid || !Array.isArray(participants) || participants.length === 0) return;

      let groupSubject = 'الجروب';
      try {
        const meta = await sock.groupMetadata(groupJid);
        if (meta?.subject) groupSubject = meta.subject;
      } catch {}

      for (const rawParticipant of participants) {
        const userJid = decodeJid(rawParticipant);
        const userNumber = userJid.split('@')[0];

        let profilePicUrl = null;
        try {
          profilePicUrl = await sock.profilePictureUrl(userJid, 'image');
        } catch {}

        if (action === 'add') {
          const welcomeText = formatBold(
            `${headerDecor}\n\n🎉 أهلاً بك يا @${userNumber} في ${groupSubject}!\n نتمنى لك وقتًا ممتعًا معنا.`
          );
          if (profilePicUrl) {
            await sock.sendMessage(groupJid, {
              image: { url: profilePicUrl },
              caption: welcomeText,
              mentions: [userJid]
            });
          } else {
            await sock.sendMessage(groupJid, {
              text: welcomeText,
              mentions: [userJid]
            });
          }
        } else if (action === 'remove') {
          const byeText = formatBold(
            `${headerDecor}\n\n👋 مع السلامة يا @${userNumber}، نورتنا في ${groupSubject}.`
          );
          if (profilePicUrl) {
            await sock.sendMessage(groupJid, {
              image: { url: profilePicUrl },
              caption: byeText,
              mentions: [userJid]
            });
          } else {
            await sock.sendMessage(groupJid, {
              text: byeText,
              mentions: [userJid]
            });
          }
        }
      }
    } catch (err) {
      console.error('خطأ في حدث دخول/خروج الأعضاء:', err?.message || err);
    }
  });

  // --- استقبال الرسائل والأوامر والألعاب ---
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        if (msg.key?.remoteJid === 'status@broadcast') continue;

        const chatId = decodeJid(msg.key.remoteJid);
        const senderJid = decodeJid(msg.key.fromMe ? OWNER_JID : (msg.key.participant || chatId));
        const isGroup = chatId.endsWith('@g.us');
        const body = extractMessageText(msg).trim();

        // حذف رسائل المكتومين تلقائيًا في الجروبات
        if (isGroup && mutedUsers.has(senderJid) && !msg.key.fromMe) {
          try {
            await sock.sendMessage(chatId, { delete: msg.key });
          } catch {}
          continue;
        }

        // قصر الأوامر والردود على المالك فقط
        if (!isOwner(senderJid)) continue;

        const replyBold = async (text, extra = {}) => {
          return sock.sendMessage(
            chatId,
            {
              text: formatBold(text),
              ...extra
            },
            { quoted: msg }
          );
        };

        // التحقق من وجود لعبة نشطة في الشات أولاً
        const game = activeGames.get(chatId);
        if (game && body && !body.startsWith('.')) {
          const normalizedInput = normalizeText(body);
          const allAccepted = [game.answer, ...(game.aliases || [])].map(normalizeText);
          const numIndex = Number(normalizedInput) - 1;
          const isOptionMatch =
            Array.isArray(game.options) &&
            Number.isInteger(numIndex) &&
            numIndex >= 0 &&
            numIndex < game.options.length &&
            normalizeText(game.options[numIndex]) === normalizeText(game.answer);

          const isMatch =
            isOptionMatch || allAccepted.some((ans) => ans && normalizedInput === ans);

          if (isMatch) {
            clearTimeout(game.timer);
            activeGames.delete(chatId);
            const newPoints = addPoints(senderJid, 1);
            await replyBold(
              `✅ إجابة صحيحة!\nالاسم: ${game.answer}\n🏆 رصيد نقاطك الآن: ${newPoints}`
            );
            continue;
          } else {
            game.attemptsLeft -= 1;
            if (game.attemptsLeft > 0) {
              await replyBold(
                `❌ إجابة غير صحيحة، حاول مرة أخرى.\n📌 المحاولات المتبقية: ${game.attemptsLeft}`
              );
              continue;
            } else {
              clearTimeout(game.timer);
              activeGames.delete(chatId);
              await replyBold(
                `⌛ انتهت المحاولات!\nالإجابة الصحيحة كانت: ${game.answer}`
              );
              continue;
            }
          }
        }

        if (!body) continue;

        const parts = body.split(/\s+/);
        const command = parts[0].toLowerCase();
        const args = parts.slice(1);
        const mentioned = getMentionedJids(msg);
        const quoted = getQuotedInfo(msg);

        const resolveTargetJid = () => {
          if (mentioned.length > 0) return mentioned[0];
          if (quoted.participant) return quoted.participant;
          return null;
        };

        // 1. تست
        if (command === 'تست') {
          await replyBold(`${headerDecor}\n\n✅ البوت شغال تمام ومستعد للأوامر.`);
        }

        // 2. بوت
        else if (command === 'بوت') {
          await replyBold(
            `${headerDecor}\n\n🤖 أنا جاهز يا لورد! اكتب أمرك:\n` +
            `تست | كتم | فك_الكتم | كشف | قفل | فتح | حذف | منشن | انذار | اعفاء_انذار | ترقيه | اعفاء | بروفايل | طرد | علم | احزر | نكته`
          );
        }

        // 3. كتم
        else if (command === 'كتم') {
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لكتمه.');
            continue;
          }
          mutedUsers.add(target);
          await replyBold(`🔇 تم كتم @${target.split('@')[0]} بنجاح.`, { mentions: [target] });
        }

        // 4. فك_الكتم
        else if (command === 'فك_الكتم') {
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لفك الكتم عنه.');
            continue;
          }
          mutedUsers.delete(target);
          await replyBold(`🔊 تم فك الكتم عن @${target.split('@')[0]} بنجاح.`, { mentions: [target] });
        }

        // 5. كشف
        else if (command === 'كشف') {
          const qMsg = quoted.quotedMessage;
          const viewOnceInner =
            qMsg?.viewOnceMessage?.message ||
            qMsg?.viewOnceMessageV2?.message ||
            qMsg?.viewOnceMessageV2Extension?.message ||
            qMsg;

          if (!viewOnceInner) {
            await replyBold('⚠️ رد بالأمر "كشف" على صورة أو فيديو عرض لمرة واحدة.');
            continue;
          }

          if (viewOnceInner.imageMessage) {
            const stream = await downloadContentFromMessage(viewOnceInner.imageMessage, 'image');
            let buffer = Buffer.from([]);
            for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
            await sock.sendMessage(
              chatId,
              {
                image: buffer,
                caption: formatBold(`${headerDecor}\n\n👁️ تم كشف الصورة بنجاح.`)
              },
              { quoted: msg }
            );
          } else if (viewOnceInner.videoMessage) {
            const stream = await downloadContentFromMessage(viewOnceInner.videoMessage, 'video');
            let buffer = Buffer.from([]);
            for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
            await sock.sendMessage(
              chatId,
              {
                video: buffer,
                caption: formatBold(`${headerDecor}\n\n👁️ تم كشف الفيديو بنجاح.`)
              },
              { quoted: msg }
            );
          } else {
            await replyBold('⚠️ الرسالة المحددة لا تحتوي على صورة أو فيديو قابل للكشف.');
          }
        }

        // 6. قفل
        else if (command === 'قفل') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          await sock.groupSettingUpdate(chatId, 'announcement');
          await replyBold('🔒 تم قفل الجروب (الرسائل للمشرفين فقط).');
        }

        // 7. فتح
        else if (command === 'فتح') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          await sock.groupSettingUpdate(chatId, 'not_announcement');
          await replyBold('🔓 تم فتح الجروب للجميع.');
        }

        // 8. حذف
        else if (command === 'حذف') {
          if (!quoted.stanzaId) {
            await replyBold('⚠️ رد على الرسالة التي تريد حذفها بالأمر "حذف".');
            continue;
          }
          await sock.sendMessage(chatId, {
            delete: {
              remoteJid: chatId,
              fromMe: quoted.participant === OWNER_JID,
              id: quoted.stanzaId,
              participant: quoted.participant || undefined
            }
          });
        }

        // 9. منشن
        else if (command === 'منشن') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          const meta = await sock.groupMetadata(chatId);
          const members = meta.participants.map((p) => decodeJid(p.id));
          const extraText = args.join(' ') || 'نداء للجميع';
          const mentionLines = members.map((jid, idx) => `${idx + 1}. @${jid.split('@')[0]}`).join('\n');
          await replyBold(
            `${headerDecor}\n\n📢 ${extraText}\n\n${mentionLines}`,
            { mentions: members }
          );
        }

        // 10. انذار
        else if (command === 'انذار') {
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لإعطائه إنذار.');
            continue;
          }
          const currentWarns = (warningsMap.get(target) || 0) + 1;
          warningsMap.set(target, currentWarns);

          if (currentWarns >= 3) {
            warningsMap.set(target, 0);
            if (isGroup) {
              try {
                await sock.groupParticipantsUpdate(chatId, [target], 'remove');
                await replyBold(
                  `🚫 وصل @${target.split('@')[0]} إلى 3/3 إنذارات وتم طرده تلقائيًا.`,
                  { mentions: [target] }
                );
              } catch {
                await replyBold(
                  `⚠️ وصل @${target.split('@')[0]} إلى 3/3 إنذارات، تعذر الطرد (تأكد من صلاحيات الإشراف).`,
                  { mentions: [target] }
                );
              }
            } else {
              await replyBold(`⚠️ وصل @${target.split('@')[0]} إلى 3/3 إنذارات.`, { mentions: [target] });
            }
          } else {
            await replyBold(
              `⚠️ تم توجيه إنذار إلى @${target.split('@')[0]}\n📌 عدد الإنذارات: ${currentWarns}/3`,
              { mentions: [target] }
            );
          }
        }

        // 11. اعفاء_انذار
        else if (command === 'اعفاء_انذار') {
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لإعفاء إنذاره.');
            continue;
          }
          const currentWarns = warningsMap.get(target) || 0;
          if (currentWarns <= 0) {
            await replyBold(`ℹ️ العضو @${target.split('@')[0]} ليس لديه إنذارات حالية.`, { mentions: [target] });
            continue;
          }
          const nextWarns = currentWarns - 1;
          warningsMap.set(target, nextWarns);
          await replyBold(
            `✅ تم إعفاء إنذار واحد عن @${target.split('@')[0]}\n📌 الإنذارات المتبقية: ${nextWarns}/3`,
            { mentions: [target] }
          );
        }

        // 12. ترقيه
        else if (command === 'ترقيه') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لترقيته كمشرف.');
            continue;
          }
          await sock.groupParticipantsUpdate(chatId, [target], 'promote');
          await replyBold(`👑 تم ترقية @${target.split('@')[0]} إلى مشرف.`, { mentions: [target] });
        }

        // 13. اعفاء
        else if (command === 'اعفاء') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لإعفائه من الإشراف.');
            continue;
          }
          await sock.groupParticipantsUpdate(chatId, [target], 'demote');
          await replyBold(`📉 تم إعفاء @${target.split('@')[0]} من الإشراف.`, { mentions: [target] });
        }

        // 14. بروفايل
        else if (command === 'بروفايل') {
          const target = resolveTargetJid() || senderJid;
          const pts = userPointsMap.get(target) || 0;
          const warns = warningsMap.get(target) || 0;
          const isMuted = mutedUsers.has(target) ? 'مكتوم 🔇' : 'غير مكتوم 🔊';

          let picUrl = null;
          try {
            picUrl = await sock.profilePictureUrl(target, 'image');
          } catch {}

          const profileInfo = formatBold(
            `${headerDecor}\n\n👤 الملف الشخصي: @${target.split('@')[0]}\n` +
            `🏆 النقاط: ${pts}\n` +
            `⚠️ الإنذارات: ${warns}/3\n` +
            `📌 الحالة: ${isMuted}`
          );

          if (picUrl) {
            await sock.sendMessage(
              chatId,
              { image: { url: picUrl }, caption: profileInfo, mentions: [target] },
              { quoted: msg }
            );
          } else {
            await replyBold(profileInfo, { mentions: [target] });
          }
        }

        // 15. طرد
        else if (command === 'طرد') {
          if (!isGroup) {
            await replyBold('⚠️ هذا الأمر خاص بالجروبات فقط.');
            continue;
          }
          const target = resolveTargetJid();
          if (!target) {
            await replyBold('⚠️ منشن العضو أو رد على رسالته لطرده من الجروب.');
            continue;
          }
          await sock.groupParticipantsUpdate(chatId, [target], 'remove');
          await replyBold(`👢 تم طرد @${target.split('@')[0]} من الجروب.`, { mentions: [target] });
        }

        // 16. علم (صورة العلم الحقيقية من أعلام العالم، 60 ثانية، محاولتان)
        else if (command === 'علم') {
          if (activeGames.has(chatId)) {
            clearTimeout(activeGames.get(chatId).timer);
            activeGames.delete(chatId);
          }

          const correctItem = flagsData[Math.floor(Math.random() * flagsData.length)];
          const distractors = shuffleArray(
            flagsData.filter((item) => item.country !== correctItem.country)
          ).slice(0, 3);
          const options = shuffleArray([correctItem, ...distractors]);

          const optionsText = options
            .map((opt, idx) => `${idx + 1}- ${opt.country}`)
            .join('\n');

          const timer = setTimeout(async () => {
            if (activeGames.has(chatId)) {
              activeGames.delete(chatId);
              await sock.sendMessage(chatId, {
                text: formatBold(`⌛ انتهى الوقت (60 ثانية)!\nالعلم كان لدولة: ${correctItem.country}`)
              });
            }
          }, 60 * 1000);

          activeGames.set(chatId, {
            type: 'flag',
            answer: correctItem.country,
            aliases: correctItem.aliases,
            options: options.map((o) => o.country),
            attemptsLeft: 2,
            timer
          });

          const flagCaption = formatBold(
            `${headerDecor}\n\n🚩 لعبة الأعلام: علم أي دولة هذه الصورة؟\n\n` +
            `${optionsText}\n\n⏳ الوقت: 60 ثانية | 🎯 المحاولات: 2`
          );

          try {
            const flagBuffer = await fetchImageBuffer(correctItem.imageUrl);
            await sock.sendMessage(
              chatId,
              { image: flagBuffer, caption: flagCaption },
              { quoted: msg }
            );
          } catch {
            await replyBold(flagCaption);
          }
        }

        // 17. احزر (55 شخصية أنمي عشوائية بصور، 30 ثانية، محاولتان)
        else if (command === 'احزر') {
          if (activeGames.has(chatId)) {
            clearTimeout(activeGames.get(chatId).timer);
            activeGames.delete(chatId);
          }

          const correctChar = animeCharactersData[Math.floor(Math.random() * animeCharactersData.length)];
          const distractors = shuffleArray(
            animeCharactersData.filter((c) => c.name !== correctChar.name)
          ).slice(0, 3);
          const options = shuffleArray([correctChar, ...distractors]);

          const optionsText = options
            .map((opt, idx) => `${idx + 1}- ${opt.name}`)
            .join('\n');

          const timer = setTimeout(async () => {
            if (activeGames.has(chatId)) {
              activeGames.delete(chatId);
              await sock.sendMessage(chatId, {
                text: formatBold(`⌛ انتهى الوقت (30 ثانية)!\nالشخصية كانت: ${correctChar.name}`)
              });
            }
          }, 30 * 1000);

          activeGames.set(chatId, {
            type: 'anime',
            answer: correctChar.name,
            aliases: correctChar.aliases,
            options: options.map((o) => o.name),
            attemptsLeft: 2,
            timer
          });

          const animeCaption = formatBold(
            `${headerDecor}\n\n🎭 احزر شخصية الأنمي:\n💡 تلميح: ${correctChar.hint}\n\n` +
            `${optionsText}\n\n⏳ الوقت: 30 ثانية | 🎯 المحاولات: 2`
          );

          try {
            const charBuffer = await fetchImageBuffer(correctChar.imageUrl);
            await sock.sendMessage(
              chatId,
              { image: charBuffer, caption: animeCaption },
              { quoted: msg }
            );
          } catch {
            await replyBold(animeCaption);
          }
        }

        // 18. نكته
        else if (command === 'نكته') {
          const randomJoke = jokesList[Math.floor(Math.random() * jokesList.length)];
          await replyBold(`${headerDecor}\n\n😂 ${randomJoke}`);
        }
      } catch (err) {
        console.error('خطأ أثناء معالجة رسالة أو أمر:', err?.message || err);
      }
    }
  });
}

startBot();
