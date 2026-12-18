// Scalar adaptation of AVX2 argselect and qselect in x86-simd-sort.
// Copyright (c) 2022, Intel. See licenses/x86-simd-sort.txt.
// NumPy 2.4.1 pins x86-simd-sort at 6a7a01da4b0dfde108aa626a2364c954e2c50fe1.
import {directKeyNetwork} from './numpy-x86-key-network.js';
import {windowsSortRange} from './numpy-windows-sort.js';

const argLanes = 4;
const networkCutoff = 256;

function bitonic(order, compare, low, high) {
    const size = high - low;
    let capacity = 1;
    while (capacity < size) capacity *= 2;
    const entries = order.slice(low, high);
    entries.length = capacity;
    const exchange = (i,j) => {
        // Padded lanes are above every key. Equal keys keep their own
        // payload at each compare-exchange, not their original index order.
        if (entries[j] !== undefined && (entries[i] === undefined || compare(entries[i],entries[j]) > 0)) {
            [entries[i],entries[j]] = [entries[j],entries[i]];
        }
    };
    for (let block=2;block<=capacity;block*=2) {
        for (let base=0;base<capacity;base+=block) {
            for (let offset=0;offset<block/2;offset++) exchange(base+offset,base+block-1-offset);
        }
        for (let step=block/4;step>=1;step/=2) {
            for (let base=0;base<capacity;base+=2*step) {
                for (let offset=0;offset<step;offset++) exchange(base+offset,base+offset+step);
            }
        }
    }
    for (let i=0;i<size;i++) order[low+i] = entries[i];
}

function split(order, compare, low, high, pivot, lanes, vectors, direct) {
    const batch = lanes*vectors;
    let min=order[low],max=min;
    const track = index => {
        if (compare(index,min)<0) min=index;
        if (compare(index,max)>0) max=index;
    };
    for (let i=(high-low)%(direct?lanes:batch);i>0;i--) {
        const index=order[low];
        track(index);
        if (compare(index,pivot)<0) low++;
        else {
            high--;
            [order[low],order[high]]=[order[high],order[low]];
        }
    }
    // Reserve both end batches. Consume the side with fewer occupied
    // output slots. AVX2 packs lower keys forward and upper keys backward
    // within each vector before storing them at the two frontiers.
    // Direct selection delays its extra complete vectors to the end.
    // Indirect selection aligns using only the preceding scalar loop.
    const align=direct?(high-low)%batch:0;
    const extra=order.slice(low,low+align);
    const first=order.slice(low+align,low+align+batch),last=order.slice(high-batch,high);
    let left=low+align+batch,right=high-batch,nextLow=low,nextHigh=high;
    const upper=new Array(lanes);
    const compress = group => {
        for (let base=0;base<group.length;base+=lanes) {
            let count=0;
            for (let i=base;i<base+lanes;i++) {
                const index=group[i];
                track(index);
                if (compare(index,pivot)<0) order[nextLow++]=index;
                else upper[count++]=index;
            }
            nextHigh-=count;
            for (let i=0;i<count;i++) order[nextHigh+i]=upper[count-1-i];
        }
    };
    while (left<right) {
        if (nextHigh-right<left-nextLow) {
            right-=batch;
            compress(order.slice(right,right+batch));
        } else {
            const group=order.slice(left,left+batch);
            left+=batch;
            compress(group);
        }
    }
    compress(first);
    compress(last);
    compress(extra);
    return {mid:nextLow,min,max};
}

export function x86ArgPartition(order, compare, kth) {
    let low=0,high=order.length;
    let steps=2*Math.floor(Math.log2(high));
    while (high-low>networkCutoff && steps>0) {
        steps--;
        const stride=Math.floor((high-low-1)/argLanes);
        const sample=Array.from({length:argLanes},(_,i)=>order[low+(i+1)*stride]).sort(compare);
        const pivot=sample[argLanes/2];
        const {mid,min,max}=split(order,compare,low,high,pivot,argLanes,4,false);
        if (kth<mid && compare(pivot,min)!==0) high=mid;
        else if (kth>=mid && compare(pivot,max)!==0) low=mid;
        else return;
    }
    if (steps===0) windowsSortRange(order,compare,low,high);
    else bitonic(order,compare,low,high);
}

export function x86Partition(order, compare, kth, wide64, isNaNAt, mixedZeros=false) {
    let low=0,high=order.length;
    if (high<2) return;
    const lanes=wide64?4:8,unroll=wide64?8:4,cutoff=wide64?64:256;
    let steps=2*Math.floor(Math.log2(high));
    if (isNaNAt) {
        // Move NaNs to the tail using the native two-ended swap. If the
        // desired position is in that tail there is no further selection.
        let i=0;
        while (i<high) {
            if (isNaNAt(order[i])) {
                high--;
                [order[i],order[high]]=[order[high],order[i]];
            } else i++;
        }
        if (kth>=high) return;
    }
    while (high-low>cutoff && steps>0) {
        steps--;
        const stride=Math.floor((high-low-1)/lanes);
        const sample=Array.from({length:lanes},(_,i)=>order[low+i*stride]).sort(compare);
        const pivot=sample[lanes/2];
        const vectors=high-low<3*unroll*lanes?1:unroll;
        const {mid,min,max}=split(order,compare,low,high,pivot,lanes,vectors,true);
        if (kth<mid && compare(pivot,min)!==0) high=mid;
        else if (kth>=mid && compare(pivot,max)!==0) low=mid;
        else return;
    }
    if (mixedZeros) {
        if (steps===0) windowsSortRange(order,compare,low,high);
        else directKeyNetwork(order,compare,low,high,lanes);
        return;
    }
    // For ordinary keys the full sorted range is identical regardless
    // of the network's underlying tie permutations.
    const rest=order.slice(low,high).sort(compare);
    for (let i=0;i<rest.length;i++) order[low+i]=rest[i];
}
