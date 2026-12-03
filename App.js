import React, { useState } from 'react';
import {
  SafeAreaView, View, Text, StyleSheet, ScrollView,
  Pressable, StatusBar
} from 'react-native';

export default function App() {
  const [online, setOnline] = useState(false);
  const [trip, setTrip] = useState('idle');

  const tripLabel = {
    idle: 'ခရီးစဉ် မစတင်ရသေးပါ',
    running: 'ခရီးစဉ် သွားနေသည်',
    paused: 'ခရီးစဉ် ခေတ္တရပ်ထားသည်',
    finished: 'ခရီးစဉ် ပြီးဆုံးပါပြီ',
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#090E19" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>FAST <Text style={styles.yellow}>TAXI</Text></Text>
            <Text style={styles.subtitle}>DRIVER APP  •  V2</Text>
          </View>
          <Pressable
            style={[styles.onlineButton, online && styles.onlineActive]}
            onPress={() => setOnline(!online)}
          >
            <View style={[styles.dot, online && styles.greenDot]} />
            <Text style={styles.onlineText}>{online ? 'ONLINE' : 'OFFLINE'}</Text>
          </Pressable>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>မင်္ဂလာပါ ယာဉ်မောင်း</Text>
          <Text style={styles.welcomeSub}>ယနေ့ ခရီးစဉ်များကို စတင်လိုက်ပါ</Text>
        </View>

        <View style={styles.map}>
          <View style={styles.mapGrid} />
          <View style={[styles.road, styles.roadOne]} />
          <View style={[styles.road, styles.roadTwo]} />
          <View style={[styles.road, styles.roadThree]} />
          <View style={[styles.road, styles.roadFour]} />
          <View style={styles.mapTag}>
            <Text style={styles.mapTagText}>YANGON • MYANMAR</Text>
          </View>
          <View style={styles.mapPin}>
            <Text style={styles.pinText}>🚕</Text>
          </View>
          <View style={styles.mapBottom}>
            <Text style={styles.mapBottomText}>မြေပုံကို နောက်အဆင့်တွင် ထည့်သွင်းပါမည်</Text>
          </View>
        </View>

        <View style={styles.gpsRow}>
          <View style={styles.gpsIcon}><Text>◎</Text></View>
          <View style={{flex: 1}}>
            <Text style={styles.gpsTitle}>GPS စနစ်</Text>
            <Text style={styles.gpsSub}>GPS မချိတ်ဆက်ရသေးပါ</Text>
          </View>
          <View style={styles.waitBadge}><Text style={styles.waitText}>WAITING</Text></View>
        </View>

        <View style={styles.fareCard}>
          <View style={styles.fareTop}>
            <Text style={styles.fareLabel}>လက်ရှိ ကျသင့်ငွေ</Text>
            <Text style={styles.currency}>MMK</Text>
          </View>
          <Text style={styles.fareAmount}>0 <Text style={styles.kyat}>ကျပ်</Text></Text>
          <View style={styles.fareDivider} />
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>0.0 <Text style={styles.statUnit}>KM</Text></Text>
              <Text style={styles.statLabel}>ခရီးအကွာအဝေး</Text>
            </View>
            <View style={styles.statLine} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>00:00</Text>
              <Text style={styles.statLabel}>ကြာချိန်</Text>
            </View>
          </View>
        </View>

        <View style={styles.tripStatus}>
          <View style={[styles.dot, trip === 'running' && styles.greenDot]} />
          <Text style={styles.tripStatusText}>{tripLabel[trip]}</Text>
        </View>

        <View style={styles.controls}>
          {trip === 'idle' || trip === 'finished' ? (
            <Pressable style={styles.startButton} onPress={() => setTrip('running')}>
              <Text style={styles.startText}>▶  ခရီးစဉ် စတင်မည်</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                style={styles.pauseButton}
                onPress={() => setTrip(trip === 'paused' ? 'running' : 'paused')}
              >
                <Text style={styles.pauseText}>{trip === 'paused' ? '▶  ပြန်စမည်' : 'Ⅱ  ခေတ္တရပ်မည်'}</Text>
              </Pressable>
              <Pressable style={styles.finishButton} onPress={() => setTrip('finished')}>
                <Text style={styles.finishText}>■  ပြီးဆုံး</Text>
              </Pressable>
            </>
          )}
        </View>

        <Text style={styles.sectionTitle}>အမြန်အသုံးပြုရန်</Text>
        <View style={styles.menuGrid}>
          <View style={styles.menuCard}>
            <Text style={styles.menuIcon}>▤</Text>
            <Text style={styles.menuTitle}>ခရီးမှတ်တမ်း</Text>
            <Text style={styles.menuSub}>Trip History</Text>
          </View>
          <View style={styles.menuCard}>
            <Text style={styles.menuIcon}>◈</Text>
            <Text style={styles.menuTitle}>ဝင်ငွေ</Text>
            <Text style={styles.menuSub}>My Earnings</Text>
          </View>
          <View style={styles.menuCard}>
            <Text style={styles.menuIcon}>⚙</Text>
            <Text style={styles.menuTitle}>ဆက်တင်</Text>
            <Text style={styles.menuSub}>Settings</Text>
          </View>
          <View style={styles.menuCard}>
            <Text style={styles.menuIcon}>?</Text>
            <Text style={styles.menuTitle}>အကူအညီ</Text>
            <Text style={styles.menuSub}>Help & Support</Text>
          </View>
        </View>

        <Text style={styles.footer}>FAST TAXI DRIVER V2 • MADE FOR MYANMAR</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090E19' },
  header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#FFFFFF', fontSize: 25, fontWeight: '900', letterSpacing: 1.5 },
  yellow: { color: '#FFC928' },
  subtitle: { color: '#718096', fontSize: 10, letterSpacing: 2, marginTop: 3 },
  onlineButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#202A3A', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20 },
  onlineActive: { backgroundColor: '#12382D' },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#8993A4', marginRight: 7 },
  greenDot: { backgroundColor: '#28D69A' },
  onlineText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11 },
  welcome: { paddingHorizontal: 20, marginTop: 10, marginBottom: 15 },
  welcomeTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  welcomeSub: { color: '#8995A8', fontSize: 12, marginTop: 5 },
  map: { height: 520, marginHorizontal: 10, borderRadius: 18, backgroundColor: '#172638', overflow: 'hidden', position: 'relative' },
  mapGrid: { ...StyleSheet.absoluteFillObject, borderWidth: 1, borderColor: '#243B50' },
  road: { position: 'absolute', height: 9, backgroundColor: '#30465A', borderRadius: 8 },
  roadOne: { width: '120%', top: 70, left: -20, transform: [{rotate: '20deg'}] },
  roadTwo: { width: '120%', top: 125, left: -20, transform: [{rotate: '-18deg'}] },
  roadThree: { width: 230, top: 80, left: 100, transform: [{rotate: '75deg'}] },
  roadFour: { width: 190, top: 30, left: -25, transform: [{rotate: '75deg'}] },
  mapTag: { position: 'absolute', top: 12, left: 12, backgroundColor: '#101D2B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  mapTagText: { color: '#AFC3D8', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  mapPin: { position: 'absolute', top: 239, left: '50%', marginLeft: -21, width: 42, height: 42, borderRadius: 22, backgroundColor: '#FFC928', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF' },
  pinText: { fontSize: 20 },
  mapBottom: { position: 'absolute', bottom: 10, alignSelf: 'center', backgroundColor: '#101D2B', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  mapBottomText: { color: '#AFC3D8', fontSize: 10 },
  gpsRow: { marginHorizontal: 16, marginTop: 12, padding: 13, backgroundColor: '#131D2B', borderRadius: 14, flexDirection: 'row', alignItems: 'center' },
  gpsIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#203247', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  gpsIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#203247', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  gpsTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  gpsSub: { color: '#8492A6', fontSize: 10, marginTop: 3 },
  waitBadge: { backgroundColor: '#30303A', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7 },
  waitText: { color: '#F5C451', fontSize: 9, fontWeight: '800' },
  fareCard: { marginHorizontal: 16, marginTop: 14, padding: 18, backgroundColor: '#172235', borderRadius: 18, borderWidth: 1, borderColor: '#293A50' },
  fareTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fareLabel: { color: '#AAB7C9', fontSize: 13 },
  currency: { color: '#FFC928', fontSize: 11, fontWeight: '900' },
  fareAmount: { color: '#FFC928', fontSize: 43, fontWeight: '900', marginTop: 5 },
  kyat: { color: '#D4DCE7', fontSize: 15, fontWeight: '600' },
  fareDivider: { height: 1, backgroundColor: '#344257', marginVertical: 14 },
  stats: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1 },
  statValue: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  statUnit: { color: '#FFC928', fontSize: 11 },
  statLabel: { color: '#8996A9', fontSize: 11, marginTop: 5 },
  statLine: { width: 1, height: 38, backgroundColor: '#344257', marginHorizontal: 15 },
  tripStatus: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 15 },
  tripStatusText: { color: '#B7C3D2', fontSize: 12 },
  controls: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, gap: 10 },
  startButton: { flex: 1, backgroundColor: '#FFC928', padding: 16, borderRadius: 13, alignItems: 'center' },
  startText: { color: '#151A24', fontSize: 15, fontWeight: '900' },
  pauseButton: { flex: 1, backgroundColor: '#26374D', padding: 15, borderRadius: 13, alignItems: 'center' },
  pauseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  finishButton: { flex: 1, backgroundColor: '#A93642', padding: 15, borderRadius: 13, alignItems: 'center' },
  finishText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  sectionTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginHorizontal: 20, marginTop: 23, marginBottom: 12 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 11 },
  menuCard: { width: '46%', margin: '2%', backgroundColor: '#131D2B', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: '#202D40' },
  menuIcon: { color: '#FFC928', fontSize: 24, marginBottom: 9 },
  menuTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  menuSub: { color: '#8492A6', fontSize: 10, marginTop: 4 },
  footer: { color: '#526176', fontSize: 9, textAlign: 'center', marginTop: 20, marginBottom: 25, letterSpacing: 1 },
});
