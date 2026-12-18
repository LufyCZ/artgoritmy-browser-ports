// Scalar adaptation of the direct AVX2 key network in x86-simd-sort.
// Copyright (c) 2022, Intel. See licenses/x86-simd-sort.txt.
// NumPy 2.4.1 pins x86-simd-sort at 6a7a01da4b0dfde108aa626a2364c954e2c50fe1.

// Each pair of base-32 digits names vectors in the upstream column
// schedule from xss-optimal-networks.hpp. The lane merges follow below.
const schedules = {
    2:'01',
    4:'0213012312',
    8:'02134657041526370123456724351436123456',
    16:'0d1c2f3e48567b9a051729346d8eafbc0123456879abcdef02134a5b6789cedf123c46578a9bde14'+
       '26587a9dbe24369cbd356879ac3456789abc6789',
    32:'0123456789abcdefghijklmnopqrstuv021346578a9bcedfgihjkmlnoqprsutv041526378c9daebf'+
       'gkhlimjnosptqurv08192a3b4c5d6e7fgohpiqjrksltmunv0g18243c5a697ebdfvhoikjslqmpnurt'+
       '1235486m7b9pacdehijlkonrqstu1h2i3j4k5a7n8obrcsdteulq3h4g5l6i798kaqbndpesfrmo1438'+
       '5g7h9lambjckeofqnsru25789ibhcgdmekfjnoqt246c9gabdheifmjpklrt568c9abdegfhikjnlmpq'+
       '356789acbedgfihkjlmnopqs3456789abcdefghijklmnopqrs',
};

export function directKeyNetwork(order, compare, low, high, lanes) {
    const size=high-low;
    let vectors=1;
    while (vectors*lanes<size) vectors*=2;
    const keys=order.slice(low,high);
    keys.length=vectors*lanes;
    // Missing keys are beyond all real keys. Represent actual values
    // by their input positions so a comparison can copy either sign bit.
    const cmp=(a,b)=>a===b?0:a===undefined?1:b===undefined?-1:compare(a,b);
    const exchangeVectors=(a,b)=>{
        for (let lane=0;lane<lanes;lane++) {
            const i=a*lanes+lane,j=b*lanes+lane;
            const first=keys[i],second=keys[j],side=cmp(first,second);
            // Both native min and max select their second operand on a
            // tie. Across vectors this can duplicate a sign of zero.
            keys[i]=side<0?first:second;
            keys[j]=side>0?first:second;
        }
    };
    const schedule=schedules[vectors]??'';
    for (let i=0;i<schedule.length;i+=2)
        exchangeVectors(parseInt(schedule[i],32),parseInt(schedule[i+1],32));

    function crossMerge(base,count,scale) {
        if (count<=1) return;
        const half=count/2;
        for (let v=base+half;v<base+count;v++) {
            for (let i=v*lanes;i<(v+1)*lanes;i+=scale) {
                for (let j=0;j<scale/2;j++) {
                    const k=i+scale-1-j;
                    [keys[i+j],keys[k]]=[keys[k],keys[i+j]];
                }
            }
        }
        for (let i=0;i<half;i++) exchangeVectors(base+i,base+count-1-i);
        crossMerge(base,half,scale);
        crossMerge(base+half,half,scale);
    }

    for (let scale=2;scale<=lanes;scale*=2) {
        crossMerge(0,vectors,scale);
        for (let step=scale;step>=2;step/=2) {
            const half=step/2;
            for (let i=0;i<keys.length;i+=step) {
                for (let j=0;j<half;j++) {
                    const a=i+j,b=i+(step===scale?step-1-j:half+j);
                    // Inside a vector the inputs are mirrored. Each
                    // lane is its own second operand and keeps its sign.
                    if (cmp(keys[a],keys[b])>0) [keys[a],keys[b]]=[keys[b],keys[a]];
                }
            }
        }
    }
    for (let i=0;i<size;i++) order[low+i]=keys[i];
}
