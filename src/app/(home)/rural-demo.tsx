import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { comparePaidKm } from '@/constants/rural';

export default function RuralDemoScreen() {
  const data = comparePaidKm();
  const increase = Number((data.cluster - data.normal).toFixed(1));
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <Pressable onPress={() => router.back()}><Text style={styles.back}>‹  Back</Text></Pressable>
    <Text style={styles.kicker}>RURAL MATCHING · DEMONSTRATION</Text><Text style={styles.title}>More paid kilometres.</Text>
    <Text style={styles.note}>Illustrative seeded scenarios only. This is not live RideNest performance data.</Text>
    <View style={styles.compare}><Metric title="Nearest driver" value={`${data.normal} km`} subtitle="paid km / trip" /><Text style={styles.vs}>VS</Text><Metric title="RideNest cluster" value={`${data.cluster} km`} subtitle="paid km / trip" highlight /></View>
    <View style={styles.card}><Text style={styles.cardTitle}>How we calculate it</Text><Text style={styles.body}>Paid kilometres per trip = (outbound trip km + paid return task km) ÷ completed outbound trips. The same 3 scenarios are used for both methods. Unpaid repositioning kilometres are excluded.</Text><Text style={styles.body}>Nearest-driver assumes no return task matching. RideNest cluster matching adds only completed paid parcel or shared return kilometres.</Text><Text style={styles.delta}>Demo difference: +{increase} paid km per trip</Text></View>
    <Text style={styles.heading}>Scenario inputs</Text>
    {data.scenarios.map((row,index)=><View style={styles.scenario} key={index}><Text style={styles.cardTitle}>Scenario {index+1}</Text><Text style={styles.body}>Outbound: {row.tripKm} km</Text><Text style={styles.body}>Nearest-driver paid return: {row.normalPaidReturnKm} km</Text><Text style={styles.body}>Cluster paid return: {row.clusterPaidReturnKm} km</Text></View>)}
    <Text style={styles.foot}>Seeded values live in src/constants/rural.ts and can be replaced with anonymized completed trip data.</Text>
  </ScrollView></SafeAreaView>;
}
function Metric({title,value,subtitle,highlight=false}:{title:string;value:string;subtitle:string;highlight?:boolean}){return <View style={[styles.metric,highlight&&styles.metricHighlight]}><Text style={[styles.metricTitle,highlight&&styles.white]}>{title}</Text><Text style={[styles.metricValue,highlight&&styles.white]}>{value}</Text><Text style={[styles.metricSub,highlight&&styles.white]}>{subtitle}</Text></View>}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#F5F7F2'},content:{padding:20,paddingBottom:40,maxWidth:600,width:'100%',alignSelf:'center'},back:{color:'#355644',fontSize:15,fontWeight:'700',paddingVertical:8},kicker:{color:'#65856E',fontSize:10,fontWeight:'800',letterSpacing:1.4,marginTop:13},title:{color:'#173728',fontSize:27,fontWeight:'800',marginTop:8},note:{color:'#78857B',fontSize:12,lineHeight:18,marginTop:7},compare:{flexDirection:'row',alignItems:'center',gap:7,marginTop:20},metric:{flex:1,minHeight:128,justifyContent:'center',alignItems:'center',backgroundColor:'#FFF',borderRadius:18,padding:12},metricHighlight:{backgroundColor:'#28764A'},metricTitle:{color:'#607165',fontSize:11,fontWeight:'700',textAlign:'center'},metricValue:{color:'#173728',fontSize:23,fontWeight:'900',marginTop:9},metricSub:{color:'#758178',fontSize:10,marginTop:4},white:{color:'#FFF'},vs:{fontSize:9,color:'#88948B',fontWeight:'800'},card:{backgroundColor:'#FFF',borderRadius:18,padding:17,marginTop:14},cardTitle:{color:'#1E3828',fontSize:14,fontWeight:'800',marginBottom:7},body:{fontSize:12,color:'#6C7C70',lineHeight:19,marginTop:5},delta:{fontSize:15,fontWeight:'800',color:'#28764A',marginTop:13},heading:{color:'#173728',fontWeight:'800',fontSize:18,marginTop:22,marginBottom:9},scenario:{backgroundColor:'#FFF',borderRadius:15,padding:15,marginBottom:8},foot:{color:'#869187',fontSize:10,lineHeight:16,marginTop:12}});
