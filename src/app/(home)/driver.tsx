import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEMO_REQUESTS, RETURN_TASKS, estimateClusterDemand, scoreDriver, VILLAGE_CLUSTERS } from '@/constants/rural';
import { useRideStore } from '@/store/ride-store';

export default function DriverScreen() {
  const accepted = useRideStore((state) => state.acceptedRequestId);
  const acceptedTasks = useRideStore((state) => state.acceptedTaskIds);
  const completedTasks = useRideStore((state) => state.completedTaskIds);
  const acceptRequest = useRideStore((state) => state.acceptRequest);
  const completeTrip = useRideStore((state) => state.completeTrip);
  const toggleTask = useRideStore((state) => state.toggleTask);
  const completeTask = useRideStore((state) => state.completeTask);
  const demand = useMemo(() => estimateClusterDemand(), []);
  const completedEarnings = RETURN_TASKS.filter((task) => completedTasks.includes(task.id)).reduce((sum, task) => sum + task.earning, 0);
  const pendingEarnings = RETURN_TASKS.filter((task) => acceptedTasks.includes(task.id)).reduce((sum, task) => sum + task.earning, 0);
  const selected = DEMO_REQUESTS.find((ride) => ride.id === accepted);
  const rank = DEMO_REQUESTS.map((ride) => ({ ride, ...scoreDriver(ride, ride.pickupKm, true, true) }))
    .sort((a, b) => b.score - a.score);
  const topCluster = demand[0];

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>‹  Back</Text></Pressable>
      <Text style={styles.kicker}>DRIVER MODE · DEMO</Text>
      <Text style={styles.title}>Make every road count.</Text>
      <Text style={styles.muted}>Requests are seeded for this preview. Connect a verified driver account and live service to receive real trips.</Text>
      <View style={styles.hero}><Text style={styles.heroLabel}>MOVE TOWARD · NEXT 15 MIN</Text><Text style={styles.heroTitle}>{topCluster?.name ?? 'No cluster forecast'}</Text><Text style={styles.heroText}>{topCluster?.label} demand · market day, school timetable and recent bookings</Text></View>
      {demand.map((item) => <View key={item.id} style={styles.demandRow}><View><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.small}>{item.villages.join(' · ')}</Text></View><Text style={styles.pill}>{item.label}</Text></View>)}
      <Text style={styles.heading}>Ride requests · ranked</Text>
      {rank.map(({ ride, score, explanation }) => <View key={ride.id} style={styles.card}>
        <View style={styles.row}><Text style={styles.cardTitle}>{ride.from} → {ride.to}</Text><Text style={styles.score}>{score}</Text></View>
        <Text style={styles.small}>{ride.rider} · {ride.pickupKm} km away · {ride.seats} seats · ₹{ride.fare}</Text>
        <Text style={styles.explanation}>{explanation}</Text>
        <Text style={styles.factor}>Match score: pickup proximity + empty-return likelihood + return-task availability</Text>
        <Pressable disabled={Boolean(accepted && accepted !== ride.id)} style={[styles.button, Boolean(accepted && accepted !== ride.id) && { opacity: 0.45 }]} onPress={() => acceptRequest(ride.id)}><Text style={styles.buttonText}>{accepted === ride.id ? 'Accepted · start trip' : accepted ? 'Vehicle assigned' : 'Accept ride'}</Text></Pressable>
      </View>)}
      {selected ? <View style={styles.success}><Text style={styles.cardTitle}>Trip in progress · {selected.id}</Text><Text style={styles.small}>After the drop-off, check eligible tasks along your return path.</Text><Pressable style={styles.complete} onPress={completeTrip}><Text style={styles.completeText}>Complete drop-off</Text></Pressable></View> : null}
      <Text style={styles.heading}>Paid return opportunities</Text>
      {RETURN_TASKS.map((task) => <View key={task.id} style={styles.card}><View style={styles.row}><Text style={styles.cardTitle}>{task.type}</Text><Text style={styles.earning}>+₹{task.earning}</Text></View><Text style={styles.small}>{task.from} → {task.to} · {task.km} km</Text><Text style={styles.explanation}>{task.note}</Text><Text style={styles.factor}>Shown as an opportunity only. Earnings count after acceptance and completion.</Text>{completedTasks.includes(task.id) ? <Text style={styles.explanation}>Completed · ₹{task.earning} earned</Text> : acceptedTasks.includes(task.id) ? <Pressable style={styles.complete} onPress={() => completeTask(task.id)}><Text style={styles.completeText}>Mark delivery complete</Text></Pressable> : <Pressable style={styles.outline} onPress={() => toggleTask(task.id)}><Text style={styles.outlineText}>Accept task</Text></Pressable>}</View>)}
      <View style={styles.earnings}><Text style={styles.heroLabel}>YOUR TRIP EARNINGS</Text><Text style={styles.earningsAmount}>₹{completedEarnings} earned · ₹{pendingEarnings} pending</Text><Text style={styles.small}>Only completed tasks count as earned income.</Text></View>
      <View style={styles.footer}><Text style={styles.small}>Clusters: {VILLAGE_CLUSTERS.length} village groups · Forecast assumptions are editable in src/constants/rural.ts</Text></View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#F5F7F2'},content:{padding:20,paddingBottom:40,maxWidth:600,width:'100%',alignSelf:'center'},back:{color:'#355644',fontSize:15,fontWeight:'700',paddingVertical:8},kicker:{color:'#65856E',fontSize:10,fontWeight:'800',letterSpacing:1.5,marginTop:12},title:{fontSize:27,fontWeight:'800',color:'#173728',marginTop:7},muted:{color:'#6F8175',lineHeight:20,fontSize:13,marginTop:7,marginBottom:16},hero:{backgroundColor:'#173F2B',borderRadius:21,padding:18,marginBottom:11},heroLabel:{color:'#A9D1B4',fontSize:9,fontWeight:'800',letterSpacing:1.3},heroTitle:{color:'#FFF',fontSize:21,fontWeight:'800',marginTop:9},heroText:{color:'#D2E6D5',fontSize:12,marginTop:5},demandRow:{backgroundColor:'#FFF',padding:14,borderRadius:14,marginBottom:7,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},card:{backgroundColor:'#FFF',padding:15,borderRadius:18,marginBottom:10,borderWidth:1,borderColor:'#E8EDE8'},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},cardTitle:{color:'#1E3828',fontWeight:'800',fontSize:14,flexShrink:1},small:{color:'#76847A',fontSize:11,marginTop:5,lineHeight:17},pill:{color:'#28764A',backgroundColor:'#E8F5EC',overflow:'hidden',paddingHorizontal:10,paddingVertical:6,borderRadius:12,fontSize:10,fontWeight:'800'},score:{fontSize:12,fontWeight:'800',color:'#28764A',backgroundColor:'#EAF5ED',padding:7,borderRadius:10},explanation:{fontSize:11,color:'#315B3F',marginTop:8},factor:{fontSize:10,color:'#89948B',marginTop:6,lineHeight:15},heading:{fontSize:18,fontWeight:'800',color:'#173728',marginTop:21,marginBottom:11},button:{backgroundColor:'#28764A',borderRadius:12,minHeight:43,alignItems:'center',justifyContent:'center',marginTop:12},buttonText:{color:'#FFF',fontWeight:'800',fontSize:12},success:{backgroundColor:'#E9F6EC',padding:15,borderRadius:16,marginBottom:6},complete:{alignSelf:'flex-start',padding:9,marginTop:8,backgroundColor:'#28764A',borderRadius:10},completeText:{color:'#FFF',fontSize:11,fontWeight:'800'},earning:{color:'#28764A',fontWeight:'900',fontSize:14},outline:{borderWidth:1,borderColor:'#BBD6C1',borderRadius:11,alignItems:'center',padding:10,marginTop:11},outlineText:{color:'#28764A',fontSize:11,fontWeight:'800'},earnings:{backgroundColor:'#E8EFE9',padding:16,borderRadius:17,marginTop:8},earningsAmount:{color:'#173728',fontSize:17,fontWeight:'800',marginTop:8},footer:{paddingVertical:15}
});
