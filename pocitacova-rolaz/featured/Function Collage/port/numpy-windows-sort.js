// Adapted from Microsoft STL (VS 2022 17.14), algorithm and heap algorithms.
// Copyright (c) Microsoft Corporation. See licenses/Microsoft-STL.txt.
// SPDX-License-Identifier: Apache-2.0 WITH LLVM-exception

const insertionCutoff=32;

function medianPartitioner(order, compare) {
    const cmp=(i,j)=>compare(order[i],order[j]);
    const swap=(i,j)=>{[order[i],order[j]]=[order[j],order[i]];};
    function median3(a,b,c) {
        if (cmp(b,a)<0) swap(a,b);
        if (cmp(c,b)<0) {
            swap(b,c);
            if (cmp(b,a)<0) swap(a,b);
        }
    }

    return function partition(first,end) {
        const mid=first+Math.floor((end-first)/2),last=end-1;
        if (last-first>40) {
            const step=Math.floor((end-first)/8);
            median3(first,first+step,first+2*step);
            median3(mid-step,mid,mid+step);
            median3(last-2*step,last-step,last);
            median3(first+step,mid,last-step);
        } else median3(first,mid,last);

        // Grow the central band of equal keys while scanning outward.
        let equalFirst=mid,equalEnd=mid+1;
        while (equalFirst>first && cmp(equalFirst-1,equalFirst)===0) equalFirst--;
        while (equalEnd<end && cmp(equalEnd,equalFirst)===0) equalEnd++;
        let scanLeft=equalFirst,scanRight=equalEnd;
        for (;;) {
            for (;scanRight<end;scanRight++) {
                const side=cmp(scanRight,equalFirst);
                if (side<0) break;
                if (side===0) swap(equalEnd++,scanRight);
            }
            for (;scanLeft>first;scanLeft--) {
                const side=cmp(scanLeft-1,equalFirst);
                if (side>0) break;
                if (side===0) swap(--equalFirst,scanLeft-1);
            }
            if (scanLeft===first && scanRight===end) return [equalFirst,equalEnd];
            if (scanLeft===first) {
                if (equalEnd!==scanRight) swap(equalFirst,equalEnd);
                equalEnd++;
                swap(equalFirst++,scanRight++);
            } else if (scanRight===end) {
                if (--scanLeft!==--equalFirst) swap(scanLeft,equalFirst);
                swap(equalFirst,--equalEnd);
            } else swap(scanRight++,--scanLeft);
        }
    };
}

function sortSmallRange(order,compare,first,end) {
    // ES stable sort gives the same order as the short insertion-sort
    // finish, including tied numeric values and multiple NaNs.
    const remaining=order.slice(first,end).sort(compare);
    for (let i=0;i<remaining.length;i++) order[first+i]=remaining[i];
}

// The AVX2 index selector delegates NaN-containing lanes to the C++
// standard library. Every resulting index, not just kth, can affect masks.
export function windowsNthElement(order, compare, kth) {
    const partition=medianPartitioner(order,compare);
    let first=0,end=order.length;
    while (end-first>insertionCutoff) {
        const [equalFirst,equalEnd]=partition(first,end);
        if (equalEnd<=kth) first=equalEnd;
        else if (equalFirst<=kth) return;
        else end=equalFirst;
    }
    sortSmallRange(order,compare,first,end);
}

function heapSortRange(order,compare,first,end) {
    function moveThroughHeap(top,size,value) {
        let hole=top;
        // Move down first, choosing the right child on ties, then
        // push the original value up from the leaf where it belongs.
        while (2*hole+1<size) {
            let child=2*hole+1;
            if (child+1<size&&compare(order[first+child],order[first+child+1])<=0) child++;
            order[first+hole]=order[first+child];
            hole=child;
        }
        while (hole>top) {
            const parent=Math.floor((hole-1)/2);
            if (compare(order[first+parent],value)>=0) break;
            order[first+hole]=order[first+parent];
            hole=parent;
        }
        order[first+hole]=value;
    }

    const size=end-first;
    for (let i=Math.floor(size/2)-1;i>=0;i--) moveThroughHeap(i,size,order[first+i]);
    for (let i=size-1;i>0;i--) {
        const tail=order[first+i];
        order[first+i]=order[first];
        moveThroughHeap(0,i,tail);
    }
}

export function windowsSortRange(order,compare,first,end) {
    const partition=medianPartitioner(order,compare);
    function sort(low,high,ideal) {
        while (high-low>insertionCutoff) {
            if (ideal<=0) {
                heapSortRange(order,compare,low,high);
                return;
            }
            const [equalFirst,equalEnd]=partition(low,high);
            ideal=Math.floor(ideal/2)+Math.floor(ideal/4);
            if (equalFirst-low<high-equalEnd) {
                sort(low,equalFirst,ideal);
                low=equalEnd;
            } else {
                sort(equalEnd,high,ideal);
                high=equalFirst;
            }
        }
        sortSmallRange(order,compare,low,high);
    }
    sort(first,end,end-first);
}
